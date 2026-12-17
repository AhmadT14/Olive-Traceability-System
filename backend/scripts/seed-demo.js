import { HDNodeWallet, JsonRpcProvider, parseEther } from "ethers";
import { CATEGORIES } from "../src/validation/categories.js";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8545";
const MNEMONIC = "test test test test test test test test test test test junk";

const ACCOUNT_INDEX = {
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

const REGISTRATIONS = [
  {
    account: "FARMER_AR",
    role: "FARMER",
    outcome: "approved",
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
  },
  {
    account: "TRANSPORTER_2",
    role: "TRANSPORTER",
    outcome: "approved",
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
    outcome: "approved",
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
  {
    account: "APPLICANT_PENDING",
    role: "MILL",
    outcome: "pending",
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
    outcome: "rejected",
    reason: "Storage licence could not be verified.",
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
  },
  {
    account: "APPLICANT_PENDING_AR",
    role: "STORAGE",
    outcome: "pending",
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
    outcome: "rejected",
    reason: "رخصة النقل منتهية، يرجى إرفاق رخصة سارية.",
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
  },
];

const ROAD_PLACES = {
  sinjil: ["Nablus-Ramallah road, near Sinjil", 32.0325, 35.265],
  anabta: ["Tulkarm-Nablus road, near Anabta", 32.3075, 35.1175],
  silatAdDhahr: ["Jenin-Nablus road, near Silat ad-Dhahr", 32.319, 35.185],
};

const atCheckpoint = (minutes, checkpoint) => ({
  delay_minutes: minutes,
  delay_reason: "checkpoint",
  delay_location: checkpoint,
});

const onTheRoad = (minutes, reason, [place, latitude, longitude]) => ({
  delay_minutes: minutes,
  delay_reason: reason,
  delay_place: place,
  delay_latitude: latitude,
  delay_longitude: longitude,
});

const DEMO_BATCHES = [
  { batchId: "NAB-2026-H4TX", until: "farm-listed" },
  { batchId: "JEN-2026-R7KM", until: "olive-reserved" },
  { batchId: "TUL-2026-W3PD", until: "olive-claimed" },
  {
    batchId: "SAL-2026-C8VN",
    until: "olive-delivered",
    delays: { olive: atCheckpoint(35, "huwwara") },
  },
  { batchId: "RAM-2026-Q2LF", until: "mill-received" },
  { batchId: "QAL-2026-M6ZB", until: "mill-listed" },
  { batchId: "NAB-2026-T9GW", until: "oil-to-storage-claimed" },
  { batchId: "JEN-2026-B5XH", until: "storage-listed" },
  {
    batchId: "TUL-2026-K2RS",
    until: "exporter-received",
    delays: {
      "oil-to-exporter": onTheRoad(60, "road_closure", ROAD_PLACES.anabta),
    },
  },
  { batchId: "SAL-2026-F7YJ", until: "importer-listed" },
  {
    batchId: "RAM-2026-D3NQ",
    until: "retailer-received",
    releases: true,
    delays: {
      olive: atCheckpoint(45, "zatara"),
      "oil-to-exporter": onTheRoad(90, "truck_breakdown", ROAD_PLACES.sinjil),
    },
  },
  { batchId: "QAL-2026-P8WE", until: "retailer-received" },
  { batchId: "NAB-2026-V4CK", until: "oil-to-storage-delivered" },
  { batchId: "JEN-2026-L6TA", until: "storage-received" },
  { batchId: "TUL-2026-X9MH", until: "oil-to-exporter-reserved" },
  {
    batchId: "SAL-2026-G2RZ",
    until: "oil-to-exporter-delivered",
    delays: { "oil-to-exporter": atCheckpoint(30, "qalandia") },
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
    farmer: "FARMER_AR",
    arabic: true,
    releases: true,
    delays: {
      olive: onTheRoad(40, "road_closure", ROAD_PLACES.silatAdDhahr),
      "oil-to-exporter": atCheckpoint(25, "container"),
    },
  },
  {
    batchId: "OLV-2026-W5NG",
    until: "storage-listed",
    farmer: "FARMER_AR",
    arabic: true,
  },
  {
    batchId: "OLV-2026-C3ZL",
    until: "olive-claimed",
    farmer: "FARMER_AR",
    arabic: true,
  },
  {
    batchId: "NAB-2026-7K3Q",
    until: "retailer-received",
    location: "Nablus",
    exact: true,
  },
];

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

const provider = new JsonRpcProvider(RPC_URL, undefined, { cacheTimeout: -1 });

const wallets = {};
function wallet(name) {
  wallets[name] ??= HDNodeWallet.fromPhrase(
    MNEMONIC,
    undefined,
    `m/44'/60'/0'/0/${ACCOUNT_INDEX[name]}`,
  ).connect(provider);
  return wallets[name];
}
const address = (name) => wallet(name).address;

const sleep = (seconds) =>
  new Promise((resolve) => setTimeout(resolve, seconds * 1000));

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
      await sleep(seconds);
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
    await sleep(1);
  }
  throw new Error(`backend at ${API_URL} did not become healthy`);
}

const tokens = {};
async function token(name) {
  if (!tokens[name]) {
    const signer = wallet(name);
    const { message } = expect(
      `nonce for ${name}`,
      await api("POST", "/auth/nonce", { body: { address: signer.address } }),
      200,
    );
    const signature = await signer.signMessage(message);
    tokens[name] = expect(
      `login as ${name}`,
      await api("POST", "/auth/login", {
        body: { address: signer.address, signature },
      }),
      200,
    ).token;
  }
  return tokens[name];
}

const call = async (name, method, path, body) =>
  api(method, path, { token: await token(name), body });

async function withDatabase(work) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

async function dropDrafts(batchId) {
  await withDatabase((client) =>
    client.query(
      "DELETE FROM pending_saves WHERE batch_id = $1 AND status = 'pending'",
      [batchId],
    ),
  );
}

async function tamperRecord(batchId, detailsType) {
  const result = await withDatabase((client) =>
    client.query(
      `UPDATE batch_events
         SET details = details || '{"oil_quality": "virgin"}'::jsonb
       WHERE batch_id = $1 AND details_type = $2`,
      [batchId, detailsType],
    ),
  );
  if (result.rowCount !== 1) {
    throw new Error(`${batchId}: no ${detailsType} record to change`);
  }
  console.log(`${batchId}: ${detailsType} record changed after mining.`);
}

async function sendAndSave({
  label,
  as,
  prepare,
  body,
  save,
  status,
  unsavedBatch,
}) {
  const prepared = expect(
    `${label} (prepare)`,
    await call(as, "POST", prepare, body),
    200,
  );
  if (unsavedBatch) await dropDrafts(unsavedBatch);
  const signer = wallet(as);
  const tx = await signer.sendTransaction({
    to: prepared.transaction.to,
    data: prepared.transaction.data,
    value: 0,
    nonce: await provider.getTransactionCount(signer.address, "latest"),
  });
  await tx.wait();
  if (unsavedBatch) {
    console.log(`${label}: mined without saving its record.`);
    return;
  }
  expectSaved(`${label} (save)`, await save(tx.hash), status);
}

async function findJob(batchId, action, transporter) {
  const [path, status] =
    action === "reserve"
      ? ["/transporter-jobs", "available"]
      : ["/transporter-jobs?mine=true", "reserved"];
  const { jobs } = expect(
    `jobs of ${transporter}`,
    await call(transporter, "GET", path),
    200,
  );
  const job = jobs.find((j) => j.batchId === batchId && j.status === status);
  if (!job) throw new Error(`no ${status} job for ${batchId}`);
  return job.id;
}

function savedRecord(savePath, txHash, body) {
  const {
    batchId,
    destinationAddress: _destination,
    targetAddress: _target,
    ...details
  } = body;
  return {
    txHash,
    ...(savePath === "/batches" ? { batchId } : {}),
    ...details,
  };
}

const round = (value) => Math.round(value * 10) / 10;
const OLIVE_TYPES = ["nabali", "souri", "nabali_mohassan", "k18", "rumi"];
const FIELDS = ["Nablus", "Jenin", "Tulkarm", "Salfit", "Ramallah", "Qalqilya"];

function batchSteps(demo, index) {
  const id = demo.batchId;
  const day = String(1 + ((index * 3) % 27)).padStart(2, "0");
  const olives = 800 + index * 75.5;
  const oil = round(olives * 0.2);
  const truck = `Truck ${10 + index}`;
  const less = (value, amount) => (demo.exact ? value : round(value - amount));
  const written = (body) => (demo.arabic ? arabicRecord(body) : body);

  const record =
    (label, as, prepare, savePath, fields) =>
    ({ unsaved } = {}) => {
      const body = written({ batchId: id, ...fields });
      return sendAndSave({
        label: `${id} ${label}`,
        as,
        prepare,
        body,
        save: (txHash) =>
          call(as, "POST", savePath, savedRecord(savePath, txHash, body)),
        status: 201,
        unsavedBatch: unsaved ? id : null,
      });
    };

  const reservation =
    (action, by = "TRANSPORTER") =>
    async ({ unsaved } = {}) => {
      const jobId = await findJob(id, action, by);
      await sendAndSave({
        label: `${id} ${action} by ${by}`,
        as: by,
        prepare: `/transporter-jobs/${jobId}/prepare-${action}`,
        save: (txHash) =>
          call(
            by,
            action === "reserve" ? "POST" : "DELETE",
            `/transporter-jobs/${jobId}/reserve`,
            { txHash },
          ),
        status: 200,
        unsavedBatch: unsaved ? id : null,
      });
    };

  const leg = (name, to, pickup, delivery) => [
    [`${name}-reserved`, reservation("reserve")],
    [
      `${name}-claimed`,
      record(
        `${name} claim`,
        "TRANSPORTER",
        "/batches/prepare-claim",
        `/batches/${id}/transporter-claim`,
        { truck_details: truck, ...pickup },
      ),
    ],
    [
      `${name}-delivered`,
      record(
        `${name} handover`,
        "TRANSPORTER",
        "/batches/prepare-handover",
        `/batches/${id}/transporter-handover`,
        { targetAddress: address(to), ...delivery, ...demo.delays?.[name] },
      ),
    ],
  ];

  const oilLeg = (name, to, quantity) =>
    leg(
      name,
      to,
      {
        quantity_picked_up: quantity,
        loading_details: "pallets strapped",
        transport_conditions: "cool, dark",
        oil_condition: "clear",
        packaging_condition: "sealed_intact",
      },
      {
        quantity_delivered: quantity,
        unloading_details: "forklift unloading",
        transport_conditions: "cool, dark",
        oil_condition: "clear",
        packaging_condition: "sealed_intact",
      },
    );

  const receipt = (as, savePath, fields) => [
    `${as.toLowerCase()}-received`,
    record(
      `${as.toLowerCase()} receipt`,
      as,
      "/batches/prepare-receipt",
      `/batches/${id}/${savePath}`,
      fields,
    ),
  ];

  const listing = (as, prepare, savePath, to, fields) => [
    `${as.toLowerCase()}-listed`,
    record(
      `${as.toLowerCase()} listing`,
      as,
      prepare,
      `/batches/${id}/${savePath}`,
      { destinationAddress: address(to), ...fields },
    ),
  ];

  const releasedBy = (transporter) => [
    `released-by-${transporter.toLowerCase()}`,
    async () => {
      await reservation("reserve", transporter)();
      await reservation("release", transporter)();
    },
  ];

  return [
    [
      "farm-listed",
      record(
        "farm create",
        demo.farmer ?? "FARMER",
        "/batches/prepare",
        "/batches",
        {
          destinationAddress: address("MILL"),
          harvest_date: `2026-10-${day}`,
          location: demo.location ?? FIELDS[index % FIELDS.length],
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
      ),
    ],
    ...(demo.releases
      ? [releasedBy("TRANSPORTER_2"), releasedBy("TRANSPORTER_3")]
      : []),
    ...leg(
      "olive",
      "MILL",
      {
        quantity_picked_up: olives,
        loading_details: "crates loaded by hand",
        transport_conditions: "shaded, ventilated",
        pickup_condition: "good",
        olive_condition: "fresh",
      },
      {
        quantity_delivered: less(olives, 1.5),
        unloading_details: "crates unloaded at the press",
        transport_conditions: "shaded, ventilated",
        olive_condition: "fresh",
      },
    ),
    receipt("MILL", "mill-intake", {
      arrival_condition: "good",
      quantity_received: less(olives, 1.5),
      olive_quality: index % 3 ? "grade_a" : "premium",
      storage_condition: "cool_ventilated_hall",
    }),
    listing("MILL", "/batches/prepare-listing", "mill-outgoing", "STORAGE", {
      pressing_date: `2026-11-${day}`,
      extraction_method: index % 2 ? "two_phase" : "cold_press",
      output_quantity: oil,
      oil_quality: "extra_virgin",
      packaging_details: "stainless steel drums",
      qr_code_reference: `QR-${id}`,
    }),
    ...oilLeg("oil-to-storage", "STORAGE", oil),
    receipt("STORAGE", "receipt", {
      quantity_received: oil,
      storage_start_date: `2026-11-${day}`,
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
    ...oilLeg("oil-to-exporter", "EXPORTER", less(oil, 0.1)),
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
    ...oilLeg("oil-to-importer", "IMPORTER", less(oil, 0.2)),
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
    ...oilLeg("oil-to-retailer", "RETAILER", less(oil, 0.3)),
    receipt("RETAILER", "receipt", {
      quantity_received: less(oil, 0.3),
      final_receipt_details: "on the shelf",
      product_condition: "good",
    }),
  ];
}

async function batchExists(batchId) {
  const response = await call("ADMIN", "GET", `/batches/${batchId}/chain`);
  if (response.status === 404) return false;
  expect(`look up ${batchId}`, response, 200);
  return true;
}

async function seedBatch(demo, index) {
  if (await batchExists(demo.batchId)) {
    console.log(`${demo.batchId} already exists; skipping.`);
    return;
  }
  const steps = batchSteps(demo, index);
  const last = steps.findIndex(([name]) => name === demo.until);
  if (last < 0) throw new Error(`${demo.batchId}: unknown step ${demo.until}`);
  for (const [, run] of steps.slice(0, last)) await run();
  await steps[last][1]({ unsaved: demo.unsaved });
  console.log(`${demo.batchId} seeded up to ${demo.until}.`);
  if (demo.tamper) await tamperRecord(demo.batchId, demo.tamper);
}

async function uploadLicence({ account, role, profile }) {
  const name = `licence-${role.toLowerCase()}.pdf`;
  const { sha256 } = expect(
    `${profile.name} licence upload`,
    await api("POST", "/attachments", {
      token: await token(account),
      headers: {
        "Content-Type": "application/pdf",
        "X-File-Name": encodeURIComponent(name),
      },
      raw: Buffer.from(`%PDF-1.4\n% Demo licence of ${profile.name}\n%%EOF\n`),
    }),
    201,
  );
  return { name, sha256 };
}

async function register(registration) {
  const { account, role, outcome, reason, profile } = registration;
  const existing = await call(account, "GET", "/registration-applications/me");
  if (existing.status === 200 && existing.body.application) {
    console.log(`${profile.name} application already exists; skipping.`);
    return;
  }
  const { application } = expect(
    `${profile.name} application`,
    await call(account, "POST", "/registration-applications", {
      role,
      profile,
      licenseCertificate: await uploadLicence(registration),
    }),
    201,
  );
  const adminPath = `/admin/registration-applications/${application.id}`;
  if (outcome === "approved") {
    await sendAndSave({
      label: `${profile.name} approval`,
      as: "ADMIN",
      prepare: `${adminPath}/prepare-approval`,
      save: (txHash) =>
        call("ADMIN", "POST", `${adminPath}/approve`, { txHash }),
      status: 200,
    });
  }
  if (outcome === "rejected") {
    expect(
      `${profile.name} rejection`,
      await call("ADMIN", "POST", `${adminPath}/reject`, { reason }),
      200,
    );
  }
  console.log(`${profile.name} application ${outcome}.`);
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
for (const registration of REGISTRATIONS) {
  if (registration.outcome !== "approved") continue;
  await register(registration);
  await fundWallet(registration.account);
}
for (const [index, demo] of DEMO_BATCHES.entries())
  await seedBatch(demo, index);
for (const registration of REGISTRATIONS) {
  if (registration.outcome !== "approved") await register(registration);
}
console.log("Demo seed done.");
