import { HDNodeWallet, JsonRpcProvider } from "ethers";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8545";
const MNEMONIC = "test test test test test test test test test test test junk";

const ACCOUNT = {
  ADMIN: 0,
  FARMER: 1,
  MILL: 2,
  TRANSPORTER: 3,
  STORAGE: 4,
  EXPORTER: 5,
  IMPORTER: 6,
  RETAILER: 7,
  APPLICANT_PENDING: 8,
  APPLICANT_REJECTED: 9,
};

const provider = new JsonRpcProvider(RPC_URL, undefined, { cacheTimeout: -1 });
const wallet = (name) =>
  HDNodeWallet.fromPhrase(
    MNEMONIC,
    undefined,
    `m/44'/60'/0'/0/${ACCOUNT[name]}`,
  ).connect(provider);
const address = (name) => wallet(name).address;

async function api(method, path, { token, body, headers, raw } = {}) {
  const response = await fetch(API_URL + path, {
    method,
    headers: {
      ...(raw ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: response.status, body: json };
}

function expect(label, response, status) {
  if (response.status !== status) {
    throw new Error(
      `${label}: ${response.status} ${JSON.stringify(response.body)}`,
    );
  }
  return response.body;
}

async function waitForBackend() {
  for (let attempt = 1; attempt <= 120; attempt += 1) {
    const health = await api("GET", "/health").catch(() => null);
    if (health?.status === 200) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`backend at ${API_URL} did not become healthy`);
}

const sessions = {};
async function session(name) {
  if (!sessions[name]) {
    const signer = wallet(name);
    const nonce = expect(
      `nonce for ${name}`,
      await api("POST", "/auth/nonce", { body: { address: signer.address } }),
      200,
    );
    const signature = await signer.signMessage(nonce.message);
    const login = expect(
      `login as ${name}`,
      await api("POST", "/auth/login", {
        body: { address: signer.address, signature },
      }),
      200,
    );
    sessions[name] = { token: login.token, signer };
  }
  return sessions[name];
}

const call = async (name, method, path, body) =>
  api(method, path, { token: (await session(name)).token, body });

async function sendPrepared(label, name, preparePath, body) {
  const { signer } = await session(name);
  const prepared = expect(
    `${label} (prepare)`,
    await call(name, "POST", preparePath, body),
    200,
  );
  const nonce = await provider.getTransactionCount(signer.address, "latest");
  const tx = await signer.sendTransaction({
    to: prepared.transaction.to,
    data: prepared.transaction.data,
    value: 0,
    nonce,
  });
  await tx.wait();
  return tx.hash;
}

async function record(label, name, preparePath, body, savePath) {
  const txHash = await sendPrepared(label, name, preparePath, body);
  const {
    batchId,
    destinationAddress: _destination,
    targetAddress: _target,
    ...details
  } = body;
  expect(
    `${label} (save)`,
    await call(name, "POST", savePath, {
      txHash,
      ...(savePath === "/batches" ? { batchId } : {}),
      ...details,
    }),
    201,
  );
}

async function openJobId(batchId) {
  const jobs = expect(
    "list open jobs",
    await call("TRANSPORTER", "GET", "/transporter-jobs"),
    200,
  ).jobs;
  const job = jobs.find(
    (j) => j.batchId === batchId && j.status === "available",
  );
  if (!job) throw new Error(`no open job for ${batchId}`);
  return job.id;
}

async function reservation(batchId, action, name = "TRANSPORTER") {
  const jobId = await openJobIdOrReserved(batchId, action);
  const txHash = await sendPrepared(
    `${batchId} ${action}`,
    name,
    `/transporter-jobs/${jobId}/prepare-${action}`,
  );
  expect(
    `${batchId} ${action} (save)`,
    await call(
      name,
      action === "reserve" ? "POST" : "DELETE",
      `/transporter-jobs/${jobId}/reserve`,
      { txHash },
    ),
    200,
  );
}

async function openJobIdOrReserved(batchId, action) {
  if (action === "reserve") return openJobId(batchId);
  const mine = expect(
    "list own jobs",
    await call("TRANSPORTER", "GET", "/transporter-jobs?mine=true"),
    200,
  ).jobs;
  const job = mine.find(
    (j) => j.batchId === batchId && j.status === "reserved",
  );
  if (!job) throw new Error(`no reserved job for ${batchId}`);
  return job.id;
}

async function uploadCertificate(batchId) {
  const name = `harvest-certificate-${batchId}.pdf`;
  const bytes = Buffer.from(
    `%PDF-1.4\n% Demo harvest certificate for ${batchId}\n%%EOF\n`,
  );
  const uploaded = expect(
    `${batchId} certificate upload`,
    await api("POST", "/attachments", {
      token: (await session("FARMER")).token,
      headers: {
        "Content-Type": "application/pdf",
        "X-File-Name": encodeURIComponent(name),
      },
      raw: bytes,
    }),
    201,
  );
  return { name, sha256: uploaded.sha256 };
}

const OLIVE_TYPES = ["Nabali", "Souri", "Nabali Mohassan", "K18", "Rumi"];
const FIELDS = ["Nablus", "Jenin", "Tulkarm", "Salfit", "Ramallah", "Qalqilya"];
const DELAY_SPOTS = ["Huwwara", "Za'tara", "Qalandia", "Container"];
const DELAY_REASONS = ["checkpoint", "road_closure"];
const round = (value) => Math.round(value * 10) / 10;

function batchData(index) {
  const day = String(1 + ((index * 3) % 27)).padStart(2, "0");
  const olives = 800 + index * 75.5;
  const oil = round(olives * 0.2);
  return {
    harvest: {
      harvest_date: `2026-10-${day}`,
      location: FIELDS[index % FIELDS.length],
      olive_type: OLIVE_TYPES[index % OLIVE_TYPES.length],
      quantity: olives,
      cultivation_method: index % 2 ? "traditional rain-fed" : "organic",
      irrigation_method: index % 2 ? "rain-fed" : "drip irrigation",
      fertilizer_details: index % 3 ? "sheep manure compost" : "none",
      pesticide_details: "none",
      harvesting_method: index % 2 ? "hand-picked with nets" : "hand-picked",
      quality_details:
        index % 3 ? "grade A, low acidity" : "premium, hand-sorted",
    },
    olives,
    oil,
    day,
    truck: `Truck ${10 + index}`,
    delay: {
      delay_minutes: 20 + index * 5,
      delay_reason: DELAY_REASONS[index % DELAY_REASONS.length],
      delay_location: DELAY_SPOTS[index % DELAY_SPOTS.length],
    },
  };
}

function stepsFor(batchId, index, options) {
  const d = batchData(index);
  const olivePickup = {
    truck_details: d.truck,
    quantity_picked_up: d.olives,
    loading_details: "crates loaded by hand",
    transport_conditions: "shaded, ventilated",
    pickup_condition: "good",
    olive_condition: "fresh",
  };
  const oilPickup = (quantity) => ({
    truck_details: d.truck,
    quantity_picked_up: quantity,
    loading_details: "pallets strapped",
    transport_conditions: "cool, dark",
    oil_condition: "clear",
    packaging_condition: "sealed",
  });
  const oilDelivery = (quantity, delay) => ({
    quantity_delivered: quantity,
    unloading_details: "forklift unloading",
    transport_conditions: "cool, dark",
    oil_condition: "clear",
    packaging_condition: "sealed",
    ...(delay ? d.delay : {}),
  });

  const leg = (kind, to, quantity, delay = false) => [
    [`${kind}-reserved`, () => reservation(batchId, "reserve")],
    [
      `${kind}-claimed`,
      () =>
        record(
          `${batchId} ${kind} claim`,
          "TRANSPORTER",
          "/batches/prepare-claim",
          {
            batchId,
            ...(kind === "olive" ? olivePickup : oilPickup(quantity)),
          },
          `/batches/${batchId}/transporter-claim`,
        ),
    ],
    [
      `${kind}-delivered`,
      () =>
        record(
          `${batchId} ${kind} handover`,
          "TRANSPORTER",
          "/batches/prepare-handover",
          {
            batchId,
            targetAddress: address(to),
            ...(kind === "olive"
              ? {
                  quantity_delivered: quantity,
                  unloading_details: "crates unloaded at the press",
                  transport_conditions: "shaded, ventilated",
                  olive_condition: "fresh",
                  ...(delay ? d.delay : {}),
                }
              : oilDelivery(quantity, delay)),
          },
          `/batches/${batchId}/transporter-handover`,
        ),
    ],
  ];

  const receipt = (name, path, details) => [
    `${name.toLowerCase()}-received`,
    () =>
      record(
        `${batchId} ${name.toLowerCase()} receipt`,
        name,
        "/batches/prepare-receipt",
        { batchId, ...details },
        `/batches/${batchId}/${path}`,
      ),
  ];

  const listing = (name, preparePath, savePath, to, details) => [
    `${name.toLowerCase()}-listed`,
    () =>
      record(
        `${batchId} ${name.toLowerCase()} listing`,
        name,
        preparePath,
        { batchId, destinationAddress: address(to), ...details },
        `/batches/${batchId}/${savePath}`,
      ),
  ];

  const oil = d.oil;
  return [
    [
      "farm-listed",
      async () => {
        const attachments = options.attachment
          ? [await uploadCertificate(batchId)]
          : [];
        await record(
          `${batchId} farm create`,
          "FARMER",
          "/batches/prepare",
          {
            batchId,
            destinationAddress: address("MILL"),
            ...d.harvest,
            ...(attachments.length ? { attachments } : {}),
          },
          "/batches",
        );
      },
    ],
    ...(options.releases
      ? [
          [
            "released-by-transporter",
            async () => {
              await reservation(batchId, "reserve");
              await reservation(batchId, "release");
            },
          ],
          [
            "released-by-farmer",
            async () => {
              await reservation(batchId, "reserve");
              await reservation(batchId, "release", "FARMER");
            },
          ],
        ]
      : []),
    ...leg("olive", "MILL", round(d.olives - 1.5), options.delays),
    receipt("MILL", "mill-intake", {
      arrival_condition: "good",
      quantity_received: round(d.olives - 1.5),
      olive_quality: index % 3 ? "A" : "Premium",
      storage_condition: "cool hall",
    }),
    listing("MILL", "/batches/prepare-listing", "mill-outgoing", "STORAGE", {
      pressing_date: `2026-11-${d.day}`,
      extraction_method: index % 2 ? "two-phase cold extraction" : "cold press",
      output_quantity: oil,
      oil_quality: "extra virgin",
      packaging_details: "stainless steel drums",
      qr_code_reference: `QR-${batchId}`,
    }),
    ...leg("oil-to-storage", "STORAGE", oil),
    receipt("STORAGE", "receipt", {
      quantity_received: oil,
      storage_start_date: `2026-11-${d.day}`,
      expected_duration: 60 + index * 5,
      conditions: "18 C, dark, nitrogen blanket",
      product_condition: "good",
    }),
    listing(
      "STORAGE",
      "/batches/prepare-storage-listing",
      "storage-outgoing",
      "EXPORTER",
      {
        quantity_released: oil,
        storage_end_date: "2026-12-20",
        product_condition: "good",
        packaging_condition: "sealed",
        loading_details: "pallets",
      },
    ),
    ...leg("oil-to-exporter", "EXPORTER", round(oil - 0.1), options.delays),
    receipt("EXPORTER", "receipt", {
      quantity_received: round(oil - 0.1),
      shipment_arrival_details: "arrived at the export warehouse",
      received_product_details: "drums intact, seals checked",
      product_condition: "good",
    }),
    listing(
      "EXPORTER",
      "/batches/prepare-exporter-listing",
      "exporter-outgoing",
      "IMPORTER",
      {
        quantity_shipped: round(oil - 0.1),
        shipment_details: `Container MSKU${1000 + index} via Allenby crossing`,
        product_condition: "good",
        packaging_condition: "sealed",
      },
    ),
    ...leg("oil-to-importer", "IMPORTER", round(oil - 0.2)),
    receipt("IMPORTER", "receipt", {
      quantity_received: round(oil - 0.2),
      shipment_arrival_details: "cleared customs in Amman",
      received_product_details: "drums intact",
      product_condition: "good",
    }),
    listing(
      "IMPORTER",
      "/batches/prepare-importer-listing",
      "importer-outgoing",
      "RETAILER",
      {
        quantity_shipped: round(oil - 0.2),
        shipment_details: "refrigerated van",
        product_condition: "good",
        packaging_condition: "bottled, 750 ml",
      },
    ),
    ...leg("oil-to-retailer", "RETAILER", round(oil - 0.3)),
    receipt("RETAILER", "receipt", {
      quantity_received: round(oil - 0.3),
      final_receipt_details: "on the shelf",
      product_condition: "good",
    }),
  ];
}

const DEMO_BATCHES = [
  { batchId: "DEMO-01", until: "farm-listed", attachment: true },
  { batchId: "DEMO-02", until: "olive-reserved" },
  { batchId: "DEMO-03", until: "olive-claimed" },
  { batchId: "DEMO-04", until: "olive-delivered", delays: true },
  { batchId: "DEMO-05", until: "mill-received" },
  { batchId: "DEMO-06", until: "mill-listed" },
  { batchId: "DEMO-07", until: "oil-to-storage-claimed" },
  { batchId: "DEMO-08", until: "storage-listed" },
  { batchId: "DEMO-09", until: "exporter-received", delays: true },
  { batchId: "DEMO-10", until: "importer-listed" },
  {
    batchId: "DEMO-11",
    until: "retailer-received",
    attachment: true,
    delays: true,
    releases: true,
  },
  { batchId: "DEMO-12", until: "retailer-received" },
  { batchId: "DEMO-13", until: "oil-to-storage-delivered" },
  { batchId: "DEMO-14", until: "storage-received" },
  { batchId: "DEMO-15", until: "oil-to-exporter-reserved" },
  { batchId: "DEMO-16", until: "oil-to-exporter-delivered", delays: true },
  { batchId: "DEMO-17", until: "exporter-listed" },
  { batchId: "DEMO-18", until: "oil-to-importer-delivered" },
  { batchId: "DEMO-19", until: "importer-received" },
  { batchId: "DEMO-20", until: "oil-to-retailer-claimed" },
  { batchId: "DEMO-21", until: "oil-to-retailer-delivered" },
];

async function batchExists(batchId) {
  return (await api("GET", `/batches/${batchId}/chain`)).status === 200;
}

async function seedBatch(demo, index) {
  if (await batchExists(demo.batchId)) {
    console.log(`${demo.batchId} already exists; skipping.`);
    return;
  }
  const steps = stepsFor(demo.batchId, index, demo);
  const last = steps.findIndex(([name]) => name === demo.until);
  if (last < 0) throw new Error(`unknown step ${demo.until}`);
  for (const [, run] of steps.slice(0, last + 1)) await run();
  console.log(`${demo.batchId} seeded up to ${demo.until}.`);
}

const APPLICATIONS = [
  {
    account: "APPLICANT_PENDING",
    role: "MILL",
    profile: {
      name: "Zeitoun Valley Press",
      location: "Tubas",
      contactPhone: "+970 59 000 0008",
      email: "applicant-mill@example.test",
      address: "Industrial zone, Tubas",
      details: {
        facilityName: "Zeitoun Valley Press",
        processingCapacity: 3000,
        certificationDetails: "Certification pending",
      },
    },
  },
  {
    account: "APPLICANT_REJECTED",
    role: "STORAGE",
    profile: {
      name: "Unverified Storage Co",
      location: "Jericho",
      contactPhone: "+970 59 000 0009",
      email: "applicant-storage@example.test",
      address: "Route 90, Jericho",
      details: {
        facilityName: "Unverified Storage Co",
        storageCapacity: 8000,
        storageConditions: "Ambient warehouse",
        certificationDetails: "None provided",
      },
    },
    reject: "Storage licence could not be verified.",
  },
];

async function seedApplication(application) {
  const existing = await call(
    application.account,
    "GET",
    "/registration-applications/me",
  );
  if (existing.status === 200 && existing.body.application) {
    console.log(
      `${application.profile.name} application already exists; skipping.`,
    );
    return;
  }
  const submitted = expect(
    `${application.profile.name} application`,
    await call(application.account, "POST", "/registration-applications", {
      role: application.role,
      profile: application.profile,
    }),
    201,
  );
  if (application.reject) {
    expect(
      `${application.profile.name} rejection`,
      await call(
        "ADMIN",
        "POST",
        `/admin/registration-applications/${submitted.application.id}/reject`,
        { reason: application.reject },
      ),
      200,
    );
  }
  console.log(
    `${application.profile.name} application ${application.reject ? "rejected" : "pending"}.`,
  );
}

await waitForBackend();
for (const [index, demo] of DEMO_BATCHES.entries())
  await seedBatch(demo, index);
for (const application of APPLICATIONS) await seedApplication(application);
console.log("Demo seed done.");
