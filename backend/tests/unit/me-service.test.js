import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { id } from "ethers";
import { stubModule, stubReader } from "../support/stubModule.js";
import { PROFILE_DETAILS } from "../support/profiles.js";

const reader = stubReader();
const eventsRepo = stubModule("db/repositories/batchEvent.repository.js", [
  "findFarmEventsByTxHashes",
]);
const batchRepo = stubModule("db/repositories/batch.repository.js", [
  "listIds",
]);
const participantsRepo = stubModule(
  "db/repositories/participant.repository.js",
  ["findProfile", "updateProfile"],
);
const jobsRepo = stubModule("db/repositories/transporterJob.repository.js", [
  "listReceivedByParty",
  "countReceivedByParty",
]);
const savesRepo = stubModule("db/repositories/pendingSave.repository.js", [
  "listForWallet",
  "countForWallet",
]);
const filesRepo = stubModule("db/repositories/attachment.repository.js", [
  "findBySha256",
]);
const {
  getMyProfile,
  listCreatedBatches,
  listMyBatches,
  listMyPendingSaves,
  listReceivedBatches,
  updateMyAvailability,
  updateMyProfile,
} = await import("../../src/services/me.service.js");

const ME = "0xAAAA000000000000000000000000000000000001";
const OTHER = "0xbbbb000000000000000000000000000000000002";
const NOBODY = "0x0000000000000000000000000000000000000000";
const user = { address: ME };
const tx = (n) => `0x${String(n).repeat(64)}`;

let roles;
let profile;
let writes;
let chainReads;
beforeEach(() => {
  roles = ["FARMER"];
  profile = {
    name: "Olive Farm",
    details: { certificationDetails: "organic" },
  };
  writes = [];
  chainReads = [];
  reader.hasRole = async (role) => roles.includes(role);
  reader.getBatch = async (batchId) => {
    chainReads.push(batchId);
    return {
      status: "Listed",
      stage: "Farm",
      custodian: ME,
      pendingTarget: NOBODY,
      destination: OTHER,
    };
  };
  participantsRepo.findProfile = async () => profile;
  participantsRepo.updateProfile = async (wallet, patch) => {
    writes.push([wallet, patch]);
    return { ...profile, ...patch };
  };
});

test("getMyProfile returns the profile with the caller's chain roles", async () => {
  roles = ["FARMER", "TRANSPORTER"];
  const view = await getMyProfile(user);
  assert.equal(view.address, ME.toLowerCase());
  assert.deepEqual(view.roles, ["FARMER", "TRANSPORTER"]);
  assert.equal(view.profile.name, "Olive Farm");
  assert.equal(view.profile.email, null);
});

test("getMyProfile is a 404 without a saved profile", async () => {
  participantsRepo.findProfile = async () => undefined;
  await assert.rejects(getMyProfile(user), { status: 404 });
});

test("updateMyProfile keeps the details of every role the wallet holds", async () => {
  roles = ["FARMER", "TRANSPORTER"];
  profile = {
    name: "Olive Farm",
    details: {
      ...PROFILE_DETAILS.FARMER,
      ...PROFILE_DETAILS.TRANSPORTER,
      certificationDetails: "Old text",
    },
  };
  await updateMyProfile(user, {
    details: { certificationDetails: "New text" },
  });
  assert.deepEqual(writes, [
    [
      ME.toLowerCase(),
      {
        details: {
          ...PROFILE_DETAILS.FARMER,
          ...PROFILE_DETAILS.TRANSPORTER,
          certificationDetails: "New text",
        },
      },
    ],
  ]);
});

test("updateMyProfile drops detail keys that belong to no held role", async () => {
  profile = {
    name: "Olive Farm",
    details: { ...PROFILE_DETAILS.FARMER, storageCapacity: 50 },
  };
  await updateMyProfile(user, { details: { certificationDetails: "Organic" } });
  assert.deepEqual(writes[0][1].details, {
    ...PROFILE_DETAILS.FARMER,
    certificationDetails: "Organic",
  });
});

test("updateMyProfile drops the removed role name keys without an error", async () => {
  roles = ["FARMER", "RETAILER"];
  profile = {
    name: "Olive Farm",
    details: { ...PROFILE_DETAILS.FARMER, ...PROFILE_DETAILS.RETAILER },
  };
  await updateMyProfile(user, {
    details: {
      farmName: "Grove",
      companyName: "Co",
      facilityName: "Plant",
      businessName: "Shop",
    },
  });
  assert.deepEqual(writes[0][1].details, {
    ...PROFILE_DETAILS.FARMER,
    ...PROFILE_DETAILS.RETAILER,
  });
});

test("updateMyProfile drops the other text when the category is changed", async () => {
  roles = ["RETAILER"];
  profile = {
    name: "Shop",
    details: {
      ...PROFILE_DETAILS.RETAILER,
      businessType: "other",
      businessTypeOther: "Farm shop",
    },
  };
  await updateMyProfile(user, { details: { businessType: "grocery" } });
  assert.deepEqual(writes[0][1].details, {
    ...PROFILE_DETAILS.RETAILER,
    businessType: "grocery",
  });

  writes = [];
  await updateMyProfile(user, { details: { retailLicenseDetails: "Renewed" } });
  assert.deepEqual(writes[0][1].details, {
    ...PROFILE_DETAILS.RETAILER,
    retailLicenseDetails: "Renewed",
    businessType: "other",
    businessTypeOther: "Farm shop",
  });

  await assert.rejects(
    updateMyProfile(user, { details: { businessType: "other" } }),
    (err) => err.status === 422,
  );
});

test("updateMyProfile stores and returns the profile coordinates", async () => {
  const body = await updateMyProfile(user, {
    latitude: 32.2211,
    longitude: 35.2544,
  });
  assert.deepEqual(writes, [
    [ME.toLowerCase(), { latitude: 32.2211, longitude: 35.2544 }],
  ]);
  assert.equal(body.profile.latitude, 32.2211);
  assert.equal(body.profile.longitude, 35.2544);
});

const CERTIFICATE = { name: "licence.pdf", sha256: "c".repeat(64) };
const storedFile = (over = {}) => ({
  sha256: CERTIFICATE.sha256,
  contentType: "application/pdf",
  uploadedBy: ME.toLowerCase(),
  ...over,
});

test("updateMyProfile replaces the licence certificate with the caller's own PDF", async () => {
  filesRepo.findBySha256 = async (hash) =>
    hash === CERTIFICATE.sha256 ? [storedFile()] : [];
  const view = await updateMyProfile(user, { licenseCertificate: CERTIFICATE });
  assert.deepEqual(writes, [
    [ME.toLowerCase(), { licenseCertificate: CERTIFICATE }],
  ]);
  assert.deepEqual(view.profile.licenseCertificate, CERTIFICATE);
});

test("updateMyProfile refuses a certificate that is missing, not a PDF or someone else's", async () => {
  filesRepo.findBySha256 = async () => [];
  await assert.rejects(
    updateMyProfile(user, { licenseCertificate: CERTIFICATE }),
    {
      status: 409,
    },
  );
  filesRepo.findBySha256 = async () => [
    storedFile({ contentType: "image/png" }),
  ];
  await assert.rejects(
    updateMyProfile(user, { licenseCertificate: CERTIFICATE }),
    {
      status: 400,
    },
  );
  filesRepo.findBySha256 = async () => [storedFile({ uploadedBy: OTHER })];
  await assert.rejects(
    updateMyProfile(user, { licenseCertificate: CERTIFICATE }),
    {
      status: 403,
    },
  );
  await assert.rejects(
    updateMyProfile(user, {
      licenseCertificate: { name: "x.pdf", sha256: "nope" },
    }),
    { status: 422 },
  );
  assert.deepEqual(writes, []);
});

test("the profile view shows no certificate until one is stored", async () => {
  const view = await getMyProfile(user);
  assert.equal(view.profile.licenseCertificate, null);
  assert.deepEqual(view.profile.certificateFiles, []);
});

test("updateMyProfile stores up to ten of the caller's own certificate PDFs", async () => {
  const isoFile = { name: "iso.pdf", sha256: "b".repeat(64) };
  filesRepo.findBySha256 = async () => [storedFile()];
  const view = await updateMyProfile(user, { certificateFiles: [isoFile] });
  assert.deepEqual(writes, [
    [ME.toLowerCase(), { certificateFiles: [isoFile] }],
  ]);
  assert.deepEqual(view.profile.certificateFiles, [isoFile]);

  writes.length = 0;
  await updateMyProfile(user, { certificateFiles: [] });
  assert.deepEqual(writes, [[ME.toLowerCase(), { certificateFiles: [] }]]);

  writes.length = 0;
  const many = Array.from({ length: 11 }, (_, index) => ({
    name: `c${index}.pdf`,
    sha256: index.toString(16).padStart(64, "0"),
  }));
  await assert.rejects(updateMyProfile(user, { certificateFiles: many }), {
    status: 422,
  });
  await assert.rejects(
    updateMyProfile(user, { certificateFiles: [isoFile, isoFile] }),
    { status: 422 },
  );
  filesRepo.findBySha256 = async () => [];
  await assert.rejects(updateMyProfile(user, { certificateFiles: [isoFile] }), {
    status: 409,
    code: "CERTIFICATE_FILE_NOT_STORED",
  });
  filesRepo.findBySha256 = async () => [storedFile({ uploadedBy: OTHER })];
  await assert.rejects(updateMyProfile(user, { certificateFiles: [isoFile] }), {
    status: 403,
    code: "CERTIFICATE_FILE_NOT_OWNED",
  });
  assert.deepEqual(writes, []);
});

test("updateMyProfile leaves details alone when they are not sent", async () => {
  await updateMyProfile(user, { name: "Renamed" });
  assert.deepEqual(writes, [[ME.toLowerCase(), { name: "Renamed" }]]);
});

test("updateMyProfile refuses bad input", async () => {
  await assert.rejects(updateMyProfile(user, {}), { status: 422 });
  await assert.rejects(
    updateMyProfile(user, { details: { certificationDetails: 42 } }),
    {
      status: 422,
    },
  );
  roles = [];
  await assert.rejects(
    updateMyProfile(user, { details: { certificationDetails: "x" } }),
    {
      status: 403,
    },
  );
  assert.deepEqual(writes, []);
});

test("updateMyAvailability writes only a known value", async () => {
  await assert.rejects(updateMyAvailability(user, { availability: "busy" }), {
    status: 422,
  });
  assert.deepEqual(
    await updateMyAvailability(user, { availability: "unavailable" }),
    {
      address: ME.toLowerCase(),
      availability: "unavailable",
    },
  );
  assert.deepEqual(writes, [
    [ME.toLowerCase(), { availability: "unavailable" }],
  ]);
});

test("listMyBatches reads only the batches whose events name the caller", async () => {
  const steps = [];
  reader.getBatchTopicsForAddress = async (address) => {
    steps.push(["topics", address]);
    return new Set([id("A"), id("C")]);
  };
  batchRepo.listIds = async () => [
    { batchId: "A" },
    { batchId: "B" },
    { batchId: "C" },
  ];
  reader.getBatch = async (batchId) => {
    chainReads.push(batchId);
    return batchId === "A"
      ? {
          status: "Listed",
          stage: "Farm",
          custodian: ME,
          pendingTarget: NOBODY,
        }
      : {
          status: "PendingHandover",
          stage: "Mill",
          custodian: OTHER,
          pendingTarget: ME,
        };
  };
  const result = await listMyBatches(user);
  assert.deepEqual(steps, [["topics", ME]]);
  assert.deepEqual(chainReads, ["A", "C"]);
  assert.deepEqual(
    result.listedByMe.map((b) => b.batchId),
    ["A"],
  );
  assert.deepEqual(
    result.awaitingMyConfirmation.map((b) => b.batchId),
    ["C"],
  );
  assert.deepEqual(result.holding, []);
});

test("listMyBatches turns a chain event read failure into a 500", async () => {
  reader.getBatchTopicsForAddress = async () => {
    throw new Error("chain unreachable");
  };
  await assert.rejects(listMyBatches(user), { status: 500 });
});

const createdFixture = () => {
  reader.getBatchCreatedEvents = async () => [
    { txHash: tx(1), blockNumber: 10, timestamp: 1_700_000_000 },
    { txHash: tx(2), blockNumber: 20, timestamp: 1_700_000_100 },
  ];
  eventsRepo.findFarmEventsByTxHashes = async () => [
    {
      eventTxHash: tx(1),
      batchId: "OLD",
      details: {
        harvest_date: "2026-09-01",
        quantity: "800",
        olive_type: "Souri",
      },
    },
    {
      eventTxHash: tx(2),
      batchId: "NEW",
      details: { harvest_date: "2026-10-01" },
    },
  ];
};

test("listCreatedBatches adds quantity and olive_type from the farm record", async () => {
  createdFixture();
  const { batches } = await listCreatedBatches(user, {});
  assert.deepEqual(
    batches.map((b) => [b.batchId, b.quantity, b.olive_type]),
    [
      ["NEW", null, null],
      ["OLD", "800", "Souri"],
    ],
  );
  assert.equal(batches[1].harvestDate, "2026-09-01");
  assert.equal(batches[1].status, "Listed");
});

test("listCreatedBatches pages before reading the chain", async () => {
  createdFixture();
  const { batches } = await listCreatedBatches(user, {
    limit: "1",
    offset: "1",
  });
  assert.deepEqual(
    batches.map((b) => b.batchId),
    ["OLD"],
  );
  assert.deepEqual(chainReads, ["OLD"]);
});

test("listCreatedBatches is a 403 for a non-farmer", async () => {
  roles = ["MILL"];
  await assert.rejects(listCreatedBatches(user, {}), { status: 403 });
});

test("listReceivedBatches reads the caller's saved receipts", async () => {
  const asked = [];
  jobsRepo.listReceivedByParty = async (party, page) => {
    asked.push([party, page]);
    return [
      {
        batchId: "B1",
        txHash: tx(3),
        detailsType: "mill_intake",
        receivedAt: new Date("2026-11-02T10:00:00Z"),
        details: { quantity_received: 99.5 },
      },
      {
        batchId: "B2",
        txHash: tx(4),
        detailsType: "storage_intake",
        receivedAt: "2026-11-01T09:00:00Z",
        details: {},
      },
    ];
  };
  const counted = [];
  jobsRepo.countReceivedByParty = async (party, filters) => {
    counted.push([party, filters]);
    return 12;
  };
  const { batches, total } = await listReceivedBatches(user, {
    limit: "5",
    offset: "2",
    query: "  nabali ",
  });
  assert.deepEqual(asked, [
    [
      ME.toLowerCase(),
      { query: "nabali", detailsType: undefined, limit: 5, offset: 2 },
    ],
  ]);
  assert.deepEqual(counted, [
    [ME.toLowerCase(), { query: "nabali", detailsType: undefined }],
  ]);
  assert.equal(total, 12);
  await assert.rejects(listReceivedBatches(user, { query: "x".repeat(101) }), {
    status: 400,
  });
  assert.deepEqual(batches, [
    {
      batchId: "B1",
      txHash: tx(3),
      detailsType: "mill_intake",
      receivedAt: "2026-11-02T10:00:00.000Z",
      quantityReceived: 99.5,
    },
    {
      batchId: "B2",
      txHash: tx(4),
      detailsType: "storage_intake",
      receivedAt: "2026-11-01T09:00:00.000Z",
      quantityReceived: null,
    },
  ]);
});

test("listReceivedBatches filters by the receipt type", async () => {
  const asked = [];
  jobsRepo.listReceivedByParty = async (party, filters) => {
    asked.push(filters.detailsType);
    return [];
  };
  jobsRepo.countReceivedByParty = async (party, filters) => {
    asked.push(filters.detailsType);
    return 0;
  };
  await listReceivedBatches(user, { detailsType: "storage_intake" });
  assert.deepEqual(asked, ["storage_intake", "storage_intake"]);
  for (const detailsType of ["farm", "mill_outgoing", "MILL_INTAKE", ""]) {
    await assert.rejects(listReceivedBatches(user, { detailsType }), {
      status: 400,
    });
  }
});

test("listReceivedBatches turns a database failure into a 500", async () => {
  jobsRepo.listReceivedByParty = async () => {
    throw new Error("db down");
  };
  await assert.rejects(listReceivedBatches(user, {}), { status: 500 });
});

test("listMyPendingSaves lists the caller's drafts with paging", async () => {
  const asked = [];
  savesRepo.listForWallet = async (wallet, page) => {
    asked.push([wallet, page]);
    return [
      {
        id: 4,
        batchId: "B9",
        detailsType: "farm",
        status: "failed",
        txHash: null,
        failureReason: "transaction reverted",
        payload: { harvest_date: "2026-10-01" },
        createdAt: new Date("2026-11-09T10:00:00Z"),
        resolvedAt: new Date("2026-11-09T10:05:00Z"),
      },
    ];
  };
  savesRepo.countForWallet = async (wallet) =>
    wallet === ME.toLowerCase() ? 3 : 0;
  const { saves, total } = await listMyPendingSaves(user, { limit: "10" });
  assert.equal(total, 3);
  assert.deepEqual(asked, [[ME.toLowerCase(), { limit: 10, offset: 0 }]]);
  assert.equal(saves[0].status, "failed");
  assert.equal(saves[0].failureReason, "transaction reverted");
  assert.deepEqual(saves[0].payload, { harvest_date: "2026-10-01" });
  await assert.rejects(listMyPendingSaves(user, { offset: "-1" }), {
    status: 400,
  });
  savesRepo.listForWallet = async () => {
    throw new Error("db down");
  };
  await assert.rejects(listMyPendingSaves(user, {}), { status: 500 });
});
