import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { stubModule, stubReader } from "../support/stubModule.js";

const reader = stubReader();
stubModule("chain/contracts.js", [], {
  provider: {},
  registry: {},
  batchCustody: {},
});
stubModule("config.js", [], { config: { CHAIN_ID: 31337 } });
stubModule("db/repositories/unitOfWork.js", ["runInTransaction"]);
const batchRepo = stubModule("db/repositories/batch.repository.js", [
  "listIds",
]);
const participantsRepo = stubModule(
  "db/repositories/participant.repository.js",
  ["findProfile", "listDirectory", "listWithNames"],
);
const { countBatchesPerStage } =
  await import("../../src/services/stats.service.js");
const { listParticipants, listRoleChanges } =
  await import("../../src/services/admin.service.js");
const { listBatchDestinations, listDestinationsForRole } =
  await import("../../src/services/destination.service.js");
const { getPublicProfile } =
  await import("../../src/services/participant.service.js");

const ADMIN = "0xAAAA000000000000000000000000000000000001";
const FARMER = "0xbbbb000000000000000000000000000000000002";
const MILL_A = "0xcccc000000000000000000000000000000000003";
const MILL_B = "0xdddd000000000000000000000000000000000004";
const STORAGE = "0xeeee000000000000000000000000000000000005";
const NOBODY = "0x0000000000000000000000000000000000000000";

const ROLE_OF = {
  [FARMER]: ["FARMER"],
  [MILL_A]: ["MILL"],
  [MILL_B]: ["MILL"],
  [STORAGE]: ["STORAGE"],
};
let chain;
beforeEach(() => {
  chain = {};
  reader.hasAdminRole = async (address) => address === ADMIN;
  reader.hasRole = async (role, address) =>
    (ROLE_OF[address.toLowerCase()] ?? []).includes(role);
  reader.getBatch = async (batchId) =>
    chain[batchId] ?? { status: "None", stage: "Farm", custodian: NOBODY };
  participantsRepo.listWithNames = async () => [
    { address: MILL_A, name: "Mill A", availability: "available" },
    { address: MILL_B, name: "Mill B", availability: "unavailable" },
    { address: STORAGE, name: "Store", availability: null },
    { address: FARMER, name: "Farm", availability: null },
  ];
});

test("countBatchesPerStage counts saved batches by chain stage", async () => {
  const ids = Array.from({ length: 30 }, (_, i) => `B${i}`);
  batchRepo.listIds = async () => ids.map((batchId) => ({ batchId }));
  ids.forEach((id, i) => {
    if (i === 0) return;
    chain[id] = { status: "Claimed", stage: i < 20 ? "Mill" : "Retailer" };
  });
  const { stages } = await countBatchesPerStage({ address: ADMIN });
  assert.deepEqual(stages, [
    { stage: "Farm", count: 0 },
    { stage: "Mill", count: 19 },
    { stage: "Storage", count: 0 },
    { stage: "Exporter", count: 0 },
    { stage: "Importer", count: 0 },
    { stage: "Retailer", count: 10 },
  ]);
});

test("countBatchesPerStage is a 403 for a non-admin and a 500 on chain failure", async () => {
  await assert.rejects(countBatchesPerStage({ address: FARMER }), {
    status: 403,
  });
  batchRepo.listIds = async () => [{ batchId: "NAB-2026-7K3Q" }];
  reader.getBatch = async () => {
    throw new Error("rpc down");
  };
  await assert.rejects(countBatchesPerStage({ address: ADMIN }), {
    status: 500,
  });
});

test("listParticipants pages the directory before reading roles", async () => {
  const roleReads = [];
  reader.hasRole = async (role, address) => {
    roleReads.push(address);
    return (ROLE_OF[address] ?? []).includes(role);
  };
  participantsRepo.listDirectory = async () => [
    { address: FARMER, name: "Farm", location: null, availability: null },
    {
      address: MILL_A,
      name: "Mill A",
      location: "Nablus",
      availability: "available",
    },
    { address: STORAGE, name: null, location: null, availability: null },
  ];
  const searched = [];
  const directory = participantsRepo.listDirectory;
  participantsRepo.listDirectory = async (filters) => {
    searched.push(filters);
    return directory(filters);
  };
  const { participants, total } = await listParticipants(
    { address: ADMIN },
    { limit: "1", offset: "1", query: "  mill " },
  );
  assert.equal(total, 3);
  assert.deepEqual(searched, [{ query: "mill" }]);
  assert.deepEqual(participants, [
    {
      address: MILL_A,
      name: "Mill A",
      location: "Nablus",
      availability: "available",
      licenseCertificate: null,
      certificateFiles: [],
      roles: ["MILL"],
    },
  ]);
  assert.deepEqual([...new Set(roleReads)], [MILL_A]);
  await assert.rejects(listParticipants({ address: FARMER }, {}), {
    status: 403,
  });
  await assert.rejects(listParticipants({ address: ADMIN }, { offset: "x" }), {
    status: 400,
  });
  await assert.rejects(
    listParticipants({ address: ADMIN }, { query: "x".repeat(101) }),
    { status: 400 },
  );
});

test("listDestinationsForRole leaves out unavailable mills", async () => {
  assert.deepEqual(await listDestinationsForRole("mill"), {
    role: "MILL",
    destinations: [{ address: MILL_A, name: "Mill A", role: "MILL" }],
  });
  await assert.rejects(listDestinationsForRole("STORAGE"), { status: 400 });
});

test("listBatchDestinations offers the next stage to the custodian only", async () => {
  chain["NAB-2026-7K3Q"] = {
    status: "Claimed",
    stage: "Mill",
    custodian: MILL_A,
  };
  const result = await listBatchDestinations(
    { address: MILL_A },
    "NAB-2026-7K3Q",
  );
  assert.deepEqual(result, {
    batchId: "NAB-2026-7K3Q",
    stage: "Mill",
    role: "STORAGE",
    destinations: [{ address: STORAGE, name: "Store", role: "STORAGE" }],
  });
  await assert.rejects(
    listBatchDestinations({ address: FARMER }, "NAB-2026-7K3Q"),
    {
      status: 403,
    },
  );
  await assert.rejects(
    listBatchDestinations({ address: MILL_A }, "QAL-2026-8NZB"),
    {
      status: 404,
    },
  );
  chain["JEN-2026-4MXP"] = {
    status: "Listed",
    stage: "Mill",
    custodian: MILL_A,
  };
  await assert.rejects(
    listBatchDestinations({ address: MILL_A }, "JEN-2026-4MXP"),
    {
      status: 409,
    },
  );
  chain["TUL-2026-9HRD"] = {
    status: "Claimed",
    stage: "Retailer",
    custodian: MILL_A,
  };
  await assert.rejects(
    listBatchDestinations({ address: MILL_A }, "TUL-2026-9HRD"),
    {
      status: 409,
    },
  );
});

test("getPublicProfile hides contact details", async () => {
  participantsRepo.findProfile = async () => ({
    name: "Mill A",
    location: "Nablus",
    latitude: 32.2211,
    longitude: 35.2544,
    email: "secret@example.com",
    contactPhone: "123",
  });
  assert.deepEqual(await getPublicProfile(MILL_A), {
    address: MILL_A,
    name: "Mill A",
    location: "Nablus",
    latitude: 32.2211,
    longitude: 35.2544,
    roles: ["MILL"],
  });
  participantsRepo.findProfile = async () => undefined;
  await assert.rejects(getPublicProfile(MILL_A), { status: 404 });
  await assert.rejects(getPublicProfile("not-an-address"), { status: 400 });
});

test("listRoleChanges pages the chain's role changes for an admin", async () => {
  reader.hasAdminRole = async (address) => address === ADMIN;
  const asked = [];
  const change = (n) => ({ action: "granted", role: "MILL", blockNumber: n });
  reader.getRoleChanges = async (address) => {
    asked.push(address);
    return [change(3), change(2), change(1)];
  };

  assert.deepEqual(await listRoleChanges({ address: ADMIN }, {}), {
    total: 3,
    changes: [change(3), change(2), change(1)],
  });
  assert.deepEqual(
    await listRoleChanges(
      { address: ADMIN },
      { limit: "1", offset: "1", address: MILL_A },
    ),
    { total: 3, changes: [change(2)] },
  );
  assert.deepEqual(asked, [null, MILL_A]);
});

test("listRoleChanges refuses a non-admin, a bad query and a chain failure", async () => {
  reader.hasAdminRole = async (address) => address === ADMIN;
  reader.getRoleChanges = async () => [];
  await assert.rejects(listRoleChanges({ address: FARMER }, {}), {
    status: 403,
  });
  await assert.rejects(
    listRoleChanges({ address: ADMIN }, { address: "0x1" }),
    {
      status: 400,
      message: "invalid address",
    },
  );
  await assert.rejects(listRoleChanges({ address: ADMIN }, { limit: "0" }), {
    status: 400,
  });
  reader.getRoleChanges = async () => {
    throw new Error("rpc down");
  };
  await assert.rejects(listRoleChanges({ address: ADMIN }, {}), {
    status: 500,
    message: "role change lookup failed",
  });
});
