import { HDNodeWallet, JsonRpcProvider, parseEther } from "ethers";
import { CATEGORIES } from "../src/validation/categories.js";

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
  FARMER_AR: 10,
  APPLICANT_PENDING_AR: 11,
  APPLICANT_REJECTED_AR: 12,
  TRANSPORTER_2: 13,
  TRANSPORTER_3: 14,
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
  for (;;) {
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
    if (response.status === 429 && json?.code === "TOO_MANY_REQUESTS") {
      const seconds = Number(response.headers.get("retry-after")) || 60;
      console.log(`rate limited on ${path}; waiting ${seconds} s.`);
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      continue;
    }
    return { status: response.status, body: json };
  }
}

function expect(label, response, status) {
  if (response.status !== status) {
    throw new Error(
      `${label}: ${response.status} ${JSON.stringify(response.body)}`,
    );
  }
  return response.body;
}

const ALREADY_SAVED = new Set([
  "BATCH_ALREADY_RECORDED",
  "RECORD_ALREADY_RECORDED",
  "RESERVATION_ALREADY_RECORDED",
]);

function expectSaved(label, response, status) {
  if (response.status === 409 && ALREADY_SAVED.has(response.body?.code)) {
    console.log(`${label}: already saved by the backend.`);
    return response.body;
  }
  return expect(label, response, status);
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

let unsavedBatch = null;

async function sendPrepared(label, name, preparePath, body) {
  const { signer } = await session(name);
  const prepared = expect(
    `${label} (prepare)`,
    await call(name, "POST", preparePath, body),
    200,
  );
  if (body?.batchId && body.batchId === unsavedBatch) {
    await dropDrafts(body.batchId);
  }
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

const ARABIC = {
  Nablus: "نابلس",
  Jenin: "جنين",
  Tulkarm: "طولكرم",
  Salfit: "سلفيت",
  Ramallah: "رام الله",
  Qalqilya: "قلقيلية",
  "sheep manure compost": "سماد روث الأغنام",
  none: "لا يوجد",
  "grade A, low acidity": "درجة أولى، حموضة منخفضة",
  "premium, hand-sorted": "ممتاز، فرز يدوي",
  "crates loaded by hand": "تحميل الصناديق يدويًا",
  "shaded, ventilated": "مظلل وجيد التهوية",
  "pallets strapped": "منصات مربوطة",
  "cool, dark": "بارد ومظلم",
  "forklift unloading": "تفريغ بالرافعة الشوكية",
  "crates unloaded at the press": "تفريغ الصناديق عند المعصرة",
  "stainless steel drums": "براميل من الفولاذ المقاوم للصدأ",
  "18 C, dark, nitrogen blanket": "18 درجة، مظلم، غطاء نيتروجين",
  pallets: "منصات",
  "arrived at the export warehouse": "وصلت إلى مستودع التصدير",
  "drums intact, seals checked": "البراميل سليمة والأختام مفحوصة",
  "cleared customs in Amman": "تم التخليص الجمركي في عمّان",
  "drums intact": "البراميل سليمة",
  "refrigerated van": "شاحنة مبردة",
  "on the shelf": "على الرف",
  "Nablus-Ramallah road, near Sinjil": "طريق نابلس - رام الله، قرب سنجل",
  "Tulkarm-Nablus road, near Anabta": "طريق طولكرم - نابلس، قرب عنبتا",
  "Jenin-Nablus road, near Silat ad-Dhahr": "طريق جنين - نابلس، قرب سيلة الظهر",
};

const ARABIC_PATTERNS = [
  [/^Truck (\d+)$/, (n) => `شاحنة ${n}`],
  [
    /^Container MSKU(\d+) via Allenby crossing$/,
    (n) => `حاوية MSKU${n} عبر معبر الكرامة`,
  ],
];

const KEEP_AS_TYPED = new Set([
  "batchId",
  "qr_code_reference",
  ...Object.keys(CATEGORIES),
]);
const arabicBatches = new Set();

function inArabic(value) {
  if (typeof value !== "string") return value;
  if (ARABIC[value] !== undefined) return ARABIC[value];
  for (const [pattern, make] of ARABIC_PATTERNS) {
    const match = value.match(pattern);
    if (match) return make(match[1]);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) || /^0x/i.test(value)) return value;
  throw new Error(`no Arabic text for "${value}"`);
}

const arabicRecord = (body) =>
  Object.fromEntries(
    Object.entries(body).map(([key, value]) => [
      key,
      KEEP_AS_TYPED.has(key) ? value : inArabic(value),
    ]),
  );

async function record(label, name, preparePath, rawBody, savePath) {
  const body = arabicBatches.has(rawBody.batchId)
    ? arabicRecord(rawBody)
    : rawBody;
  const txHash = await sendPrepared(label, name, preparePath, body);
  if (body.batchId === unsavedBatch) {
    console.log(`${body.batchId}: ${label} mined without saving its record.`);
    return;
  }
  const {
    batchId,
    destinationAddress: _destination,
    targetAddress: _target,
    ...details
  } = body;
  expectSaved(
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

async function reservation(
  batchId,
  action,
  { by = "TRANSPORTER", transporter = by } = {},
) {
  const jobId = await openJobIdOrReserved(batchId, action, transporter);
  const txHash = await sendPrepared(
    `${batchId} ${action}`,
    by,
    `/transporter-jobs/${jobId}/prepare-${action}`,
  );
  expectSaved(
    `${batchId} ${action} (save)`,
    await call(
      by,
      action === "reserve" ? "POST" : "DELETE",
      `/transporter-jobs/${jobId}/reserve`,
      { txHash },
    ),
    200,
  );
}

async function openJobIdOrReserved(batchId, action, transporter) {
  if (action === "reserve") return openJobId(batchId);
  const mine = expect(
    "list own jobs",
    await call(transporter, "GET", "/transporter-jobs?mine=true"),
    200,
  ).jobs;
  const job = mine.find(
    (j) => j.batchId === batchId && j.status === "reserved",
  );
  if (!job) throw new Error(`no reserved job for ${batchId}`);
  return job.id;
}

const OLIVE_TYPES = ["nabali", "souri", "nabali_mohassan", "k18", "rumi"];
const FIELDS = ["Nablus", "Jenin", "Tulkarm", "Salfit", "Ramallah", "Qalqilya"];
const DELAY_SPOTS = ["huwwara", "zatara", "qalandia", "container"];
const DELAY_PLACES = [
  ["Nablus-Ramallah road, near Sinjil", 32.0325, 35.265],
  ["Tulkarm-Nablus road, near Anabta", 32.3075, 35.1175],
  ["Jenin-Nablus road, near Silat ad-Dhahr", 32.319, 35.185],
];
const DELAY_REASONS = ["checkpoint", "road_closure"];
const round = (value) => Math.round(value * 10) / 10;

function delayFor(index) {
  const reason = DELAY_REASONS[index % DELAY_REASONS.length];
  const [place, latitude, longitude] =
    DELAY_PLACES[index % DELAY_PLACES.length];
  return {
    delay_minutes: 20 + index * 5,
    delay_reason: reason,
    ...(reason === "checkpoint"
      ? { delay_location: DELAY_SPOTS[index % DELAY_SPOTS.length] }
      : {
          delay_place: place,
          delay_latitude: latitude,
          delay_longitude: longitude,
        }),
  };
}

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
      cultivation_method: index % 2 ? "traditional_rain_fed" : "organic",
      irrigation_method: index % 2 ? "rain_fed" : "drip",
      fertilizer_details: index % 3 ? "sheep manure compost" : "none",
      pesticide_details: "none",
      harvesting_method: index % 2 ? "hand_picked_nets" : "hand_picked",
      quality_details:
        index % 3 ? "grade A, low acidity" : "premium, hand-sorted",
    },
    olives,
    oil,
    day,
    truck: `Truck ${10 + index}`,
    delay: delayFor(index),
  };
}

function stepsFor(batchId, index, options) {
  const d = batchData(index);
  if (options.location) d.harvest.location = options.location;
  const less = (value, amount) =>
    options.exact ? value : round(value - amount);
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
    packaging_condition: "sealed_intact",
  });
  const oilDelivery = (quantity, delay) => ({
    quantity_delivered: quantity,
    unloading_details: "forklift unloading",
    transport_conditions: "cool, dark",
    oil_condition: "clear",
    packaging_condition: "sealed_intact",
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
      () =>
        record(
          `${batchId} farm create`,
          options.farmer ?? "FARMER",
          "/batches/prepare",
          {
            batchId,
            destinationAddress: address("MILL"),
            ...d.harvest,
          },
          "/batches",
        ),
    ],
    ...(options.releases
      ? [
          [
            "released-by-transporter",
            async () => {
              await reservation(batchId, "reserve", { by: "TRANSPORTER_2" });
              await reservation(batchId, "release", { by: "TRANSPORTER_2" });
            },
          ],
          [
            "released-by-farmer",
            async () => {
              await reservation(batchId, "reserve", { by: "TRANSPORTER_3" });
              await reservation(batchId, "release", {
                by: options.farmer ?? "FARMER",
                transporter: "TRANSPORTER_3",
              });
            },
          ],
        ]
      : []),
    ...leg("olive", "MILL", less(d.olives, 1.5), options.delays),
    receipt("MILL", "mill-intake", {
      arrival_condition: "good",
      quantity_received: less(d.olives, 1.5),
      olive_quality: index % 3 ? "grade_a" : "premium",
      storage_condition: "cool_ventilated_hall",
    }),
    listing("MILL", "/batches/prepare-listing", "mill-outgoing", "STORAGE", {
      pressing_date: `2026-11-${d.day}`,
      extraction_method: index % 2 ? "two_phase" : "cold_press",
      output_quantity: oil,
      oil_quality: "extra_virgin",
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
        packaging_condition: "sealed_intact",
        loading_details: "pallets",
      },
    ),
    ...leg("oil-to-exporter", "EXPORTER", less(oil, 0.1), options.delays),
    receipt("EXPORTER", "receipt", {
      quantity_received: less(oil, 0.1),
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
        quantity_shipped: less(oil, 0.1),
        shipment_details: `Container MSKU${1000 + index} via Allenby crossing`,
        product_condition: "good",
        packaging_condition: "sealed_intact",
      },
    ),
    ...leg("oil-to-importer", "IMPORTER", less(oil, 0.2)),
    receipt("IMPORTER", "receipt", {
      quantity_received: less(oil, 0.2),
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
        quantity_shipped: less(oil, 0.2),
        shipment_details: "refrigerated van",
        product_condition: "good",
        packaging_condition: "sealed_intact",
      },
    ),
    ...leg("oil-to-retailer", "RETAILER", less(oil, 0.3)),
    receipt("RETAILER", "receipt", {
      quantity_received: less(oil, 0.3),
      final_receipt_details: "on the shelf",
      product_condition: "good",
    }),
  ];
}

const DEMO_BATCHES = [
  { batchId: "NAB-2026-H4TX", until: "farm-listed" },
  { batchId: "JEN-2026-R7KM", until: "olive-reserved" },
  { batchId: "TUL-2026-W3PD", until: "olive-claimed" },
  { batchId: "SAL-2026-C8VN", until: "olive-delivered", delays: true },
  { batchId: "RAM-2026-Q2LF", until: "mill-received" },
  { batchId: "QAL-2026-M6ZB", until: "mill-listed" },
  { batchId: "NAB-2026-T9GW", until: "oil-to-storage-claimed" },
  { batchId: "JEN-2026-B5XH", until: "storage-listed" },
  { batchId: "TUL-2026-K2RS", until: "exporter-received", delays: true },
  { batchId: "SAL-2026-F7YJ", until: "importer-listed" },
  {
    batchId: "RAM-2026-D3NQ",
    until: "retailer-received",
    delays: true,
    releases: true,
  },
  { batchId: "QAL-2026-P8WE", until: "retailer-received" },
  { batchId: "NAB-2026-V4CK", until: "oil-to-storage-delivered" },
  { batchId: "JEN-2026-L6TA", until: "storage-received" },
  { batchId: "TUL-2026-X9MH", until: "oil-to-exporter-reserved" },
  {
    batchId: "SAL-2026-G2RZ",
    until: "oil-to-exporter-delivered",
    delays: true,
  },
  { batchId: "RAM-2026-N5JV", until: "exporter-listed" },
  { batchId: "QAL-2026-Y3DP", until: "oil-to-importer-delivered" },
  { batchId: "NAB-2026-E7QS", until: "importer-received" },
  { batchId: "JEN-2026-S4WB", until: "oil-to-retailer-claimed" },
  { batchId: "TUL-2026-Z8KF", until: "oil-to-retailer-delivered" },
  {
    batchId: "SAL-2026-J6HX",
    until: "retailer-received",
    tamper: "mill_outgoing",
  },
  { batchId: "RAM-2026-U2VM", until: "oil-to-exporter-claimed", unsaved: true },
  {
    batchId: "OLV-2026-A9TR",
    until: "retailer-received",
    arabic: true,
    farmer: "FARMER_AR",
    delays: true,
    releases: true,
  },
  {
    batchId: "OLV-2026-W5NG",
    until: "storage-listed",
    arabic: true,
    farmer: "FARMER_AR",
  },
  {
    batchId: "OLV-2026-C3ZL",
    until: "olive-claimed",
    arabic: true,
    farmer: "FARMER_AR",
  },
  {
    batchId: "NAB-2026-7K3Q",
    until: "retailer-received",
    location: "Nablus",
    exact: true,
  },
];

async function withDatabase(work) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await work(client);
  } finally {
    await client.end();
  }
}

async function tamperRecord(batchId, detailsType) {
  await withDatabase(async (client) => {
    const result = await client.query(
      `UPDATE batch_events
         SET details = details || '{"oil_quality": "virgin"}'::jsonb
       WHERE batch_id = $1 AND details_type = $2`,
      [batchId, detailsType],
    );
    if (result.rowCount !== 1) {
      throw new Error(`${batchId}: no ${detailsType} record to change`);
    }
  });
  console.log(`${batchId}: ${detailsType} record changed after mining.`);
}

async function dropDrafts(batchId) {
  await withDatabase((client) =>
    client.query(
      "DELETE FROM pending_saves WHERE batch_id = $1 AND status = 'pending'",
      [batchId],
    ),
  );
}

async function batchExists(batchId) {
  const response = await call("ADMIN", "GET", `/batches/${batchId}/chain`);
  if (response.status === 404) return false;
  return expect(`look up ${batchId}`, response, 200) !== undefined;
}

async function seedBatch(demo, index) {
  if (await batchExists(demo.batchId)) {
    console.log(`${demo.batchId} already exists; skipping.`);
    return;
  }
  if (demo.arabic) arabicBatches.add(demo.batchId);
  const steps = stepsFor(demo.batchId, index, demo);
  const last = steps.findIndex(([name]) => name === demo.until);
  if (last < 0) throw new Error(`unknown step ${demo.until}`);
  for (const [, run] of steps.slice(0, last)) await run();
  unsavedBatch = demo.unsaved ? demo.batchId : null;
  try {
    await steps[last][1]();
  } finally {
    unsavedBatch = null;
  }
  console.log(`${demo.batchId} seeded up to ${demo.until}.`);
  if (demo.tamper) await tamperRecord(demo.batchId, demo.tamper);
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
        storageCapacity: 8000,
        storageConditions: "Ambient warehouse",
        certificationDetails: "None provided",
      },
    },
    reject: "Storage licence could not be verified.",
  },
];

const ARABIC_FARM = {
  account: "FARMER_AR",
  role: "FARMER",
  approve: true,
  profile: {
    name: "مزرعة بيت جالا للزيتون",
    location: "بيت جالا",
    contactPhone: "+970 59 000 0010",
    email: "farm-ar@example.test",
    address: "شارع المدارس، بيت جالا",
    details: {
      certificationDetails: "شهادة زراعة عضوية من وزارة الزراعة",
    },
  },
};

const EXTRA_TRANSPORTERS = [
  {
    account: "TRANSPORTER_2",
    role: "TRANSPORTER",
    approve: true,
    profile: {
      name: "Jordan Valley Haulage",
      location: "Jericho",
      contactPhone: "+970 59 000 0013",
      email: "transporter-2@example.test",
      address: "Amman Street, Jericho",
      details: {
        vehicleDetails:
          "Box truck, plate 3-2175-95, capacity 5 t, covered, not cooled",
        licenseDetails: "Licensed carrier",
      },
    },
  },
  {
    account: "TRANSPORTER_3",
    role: "TRANSPORTER",
    approve: true,
    profile: {
      name: "Northern Hills Freight",
      location: "Tulkarm",
      contactPhone: "+970 59 000 0014",
      email: "transporter-3@example.test",
      address: "Nablus Road, Tulkarm",
      details: {
        vehicleDetails:
          "Refrigerated van, plate 3-3308-95, capacity 3 t, cooled and covered",
        licenseDetails: "Licensed carrier",
      },
    },
  },
];

APPLICATIONS.push(
  {
    account: "APPLICANT_PENDING_AR",
    role: "STORAGE",
    profile: {
      name: "مخازن الأغوار للزيت",
      location: "أريحا",
      contactPhone: "+970 59 000 0011",
      email: "storage-ar@example.test",
      address: "المنطقة الصناعية، أريحا",
      details: {
        storageCapacity: 12000,
        storageConditions: "مستودع مبرد بعيد عن الضوء",
        certificationDetails: "بانتظار شهادة الجودة",
      },
    },
  },
  {
    account: "APPLICANT_REJECTED_AR",
    role: "TRANSPORTER",
    profile: {
      name: "نقليات الشمال",
      location: "طوباس",
      contactPhone: "+970 59 000 0012",
      email: "transport-ar@example.test",
      address: "الشارع الرئيسي، طوباس",
      details: {
        vehicleDetails:
          "شاحنتان مغطّاتان بدون تبريد، رقم اللوحة 3-4416-95 و3-4417-95، حمولة كل منهما 4 أطنان",
        licenseDetails: "رخصة نقل رقم 4471، انتهت 2026-06-30",
      },
    },
    reject: "رخصة النقل منتهية، يرجى إرفاق رخصة سارية.",
  },
);

async function uploadLicence(application) {
  const name = `licence-${application.role.toLowerCase()}.pdf`;
  const uploaded = expect(
    `${application.profile.name} licence upload`,
    await api("POST", "/attachments", {
      token: (await session(application.account)).token,
      headers: {
        "Content-Type": "application/pdf",
        "X-File-Name": encodeURIComponent(name),
      },
      raw: Buffer.from(
        `%PDF-1.4
% Demo licence of ${application.profile.name}
%%EOF
`,
      ),
    }),
    201,
  );
  return { name, sha256: uploaded.sha256 };
}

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
      licenseCertificate: await uploadLicence(application),
    }),
    201,
  );
  if (application.approve) {
    const txHash = await sendPrepared(
      `${application.profile.name} approval`,
      "ADMIN",
      `/admin/registration-applications/${submitted.application.id}/prepare-approval`,
    );
    expect(
      `${application.profile.name} approval (save)`,
      await call(
        "ADMIN",
        "POST",
        `/admin/registration-applications/${submitted.application.id}/approve`,
        { txHash },
      ),
      200,
    );
  }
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
    `${application.profile.name} application ${application.approve ? "approved" : application.reject ? "rejected" : "pending"}.`,
  );
}

async function fundWallet(name) {
  const target = address(name);
  if ((await provider.getBalance(target)) > 0n) return;
  const tx = await wallet("ADMIN").sendTransaction({
    to: target,
    value: parseEther("100"),
  });
  await tx.wait();
  console.log(`${name} funded with 100 ETH for gas.`);
}

await waitForBackend();
await seedApplication(ARABIC_FARM);
await fundWallet("FARMER_AR");
for (const transporter of EXTRA_TRANSPORTERS) {
  await seedApplication(transporter);
  await fundWallet(transporter.account);
}
for (const [index, demo] of DEMO_BATCHES.entries())
  await seedBatch(demo, index);
for (const application of APPLICATIONS) await seedApplication(application);
console.log("Demo seed done.");
