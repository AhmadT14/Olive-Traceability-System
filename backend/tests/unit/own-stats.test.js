import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { drizzle } from "drizzle-orm/node-postgres";
import { stubModule, stubReader } from "../support/stubModule.js";

stubModule("db/db.js", [], { db: drizzle.mock() });
const reader = stubReader();
const events = stubModule("db/repositories/batchEvent.repository.js", [
  "findFarmEventsByTxHashes",
]);
const participants = stubModule("db/repositories/participant.repository.js", [
  "listDirectory",
]);
const roles = stubModule("services/participant.service.js", ["readRoles"]);
const realJobs =
  await import("../../src/db/repositories/transporterJob.repository.js");
const jobs = stubModule("db/repositories/transporterJob.repository.js", [
  "countReceivedByMonth",
  "countJobsByListingType",
]);
const {
  getCreatedStatistics,
  getJobStatistics,
  getParticipantStatistics,
  getReceivedStatistics,
} = await import("../../src/services/stats.service.js");
const {
  createdStatsResponseSchema,
  jobStatsResponseSchema,
  participantStatsResponseSchema,
  receivedStatsResponseSchema,
} = await import("../../src/validation/response.schemas.js");

const offline = drizzle.mock();
const ME = "0xAAAA000000000000000000000000000000000001";
const ADMIN = "0xcccc000000000000000000000000000000000003";
const user = { address: ME };
const tx = (n) => `0x${String(n).repeat(64)}`;

let held;
beforeEach(() => {
  held = ["FARMER", "TRANSPORTER"];
  reader.hasRole = async (role) => held.includes(role);
  reader.hasAdminRole = async (address) => address === ADMIN;
});

test("received totals are grouped by UTC month and record type for completed jobs", () => {
  const { sql, params } = realJobs
    .countReceivedByMonth(ME.toLowerCase(), offline)
    .toSQL();
  assert.ok(
    sql.includes(
      `to_char("batch_events"."recorded_at" at time zone 'UTC', 'YYYY-MM')`,
    ),
    sql,
  );
  assert.ok(
    sql.includes(
      `"batch_events"."event_tx_hash" = "transporter_jobs"."receipt_tx_hash"`,
    ),
    sql,
  );
  assert.ok(
    sql.includes(`->>'quantity_received' ~ '^[0-9]+(\\.[0-9]+)?$'`),
    sql,
  );
  assert.ok(sql.includes(`group by`), sql);
  assert.deepEqual(params, [ME.toLowerCase(), "completed"]);
});

test("job totals count open jobs for everyone and the rest for the caller", () => {
  const { sql, params } = realJobs
    .countJobsByListingType(ME.toLowerCase(), offline)
    .toSQL();
  assert.ok(
    sql.includes(
      `"batch_events"."event_tx_hash" = "transporter_jobs"."listing_tx_hash"`,
    ),
    sql,
  );
  assert.ok(sql.includes(`group by "batch_events"."details_type"`), sql);
  assert.deepEqual(params, [
    "available",
    ME.toLowerCase(),
    "reserved",
    "claimed",
    "handover_pending",
    ME.toLowerCase(),
    "completed",
  ]);
});

test("created totals sum kilograms per month and count the current stages", async () => {
  reader.getBatchCreatedEvents = async () => [
    { txHash: tx(1), blockNumber: 3, timestamp: 1767225600 },
    { txHash: tx(2), blockNumber: 2, timestamp: 1764547200 },
    { txHash: tx(3), blockNumber: 1, timestamp: 1764633600 },
    { txHash: tx(4), blockNumber: 4, timestamp: 1767312000 },
  ];
  events.findFarmEventsByTxHashes = async () => [
    { eventTxHash: tx(1), batchId: "B1", details: { quantity: "100.5" } },
    { eventTxHash: tx(2), batchId: "B2", details: { quantity: 200 } },
    { eventTxHash: tx(3), batchId: "B3", details: { quantity: "bad" } },
  ];
  const stages = { B1: "Farm", B2: "Mill", B3: "Mill" };
  reader.getBatch = async (batchId) => ({
    status: "Claimed",
    stage: stages[batchId],
  });

  const stats = await getCreatedStatistics(user);
  assert.equal(stats.total, 3);
  assert.equal(stats.kilograms, 300.5);
  assert.deepEqual(stats.byMonth, [
    { month: "2025-12", batches: 2, kilograms: 200 },
    { month: "2026-01", batches: 1, kilograms: 100.5 },
  ]);
  assert.deepEqual(stats.byStage.slice(0, 3), [
    { stage: "Farm", count: 1 },
    { stage: "Mill", count: 2 },
    { stage: "Storage", count: 0 },
  ]);
  assert.ok(createdStatsResponseSchema.safeParse(stats).success);

  held = [];
  await assert.rejects(getCreatedStatistics(user), { status: 403 });
});

test("received totals add up the months and round the quantities", async () => {
  let asked;
  jobs.countReceivedByMonth = async (party) => {
    asked = party;
    return [
      {
        month: "2026-11",
        detailsType: "mill_intake",
        batches: 2,
        quantity: 1500.456,
      },
      { month: "2026-12", detailsType: "mill_intake", batches: 1, quantity: 0 },
    ];
  };
  const stats = await getReceivedStatistics(user);
  assert.equal(asked, ME.toLowerCase());
  assert.deepEqual(stats, {
    total: 3,
    byMonth: [
      {
        month: "2026-11",
        detailsType: "mill_intake",
        batches: 2,
        quantity: 1500.46,
      },
      { month: "2026-12", detailsType: "mill_intake", batches: 1, quantity: 0 },
    ],
  });
  assert.ok(receivedStatsResponseSchema.safeParse(stats).success);

  jobs.countReceivedByMonth = async () => {
    throw new Error("db down");
  };
  await assert.rejects(getReceivedStatistics(user), { status: 500 });
});

test("job totals list every stage leg in order, with jobs of no known leg last", async () => {
  jobs.countJobsByListingType = async () => [
    { listingType: "mill_outgoing", open: 2, active: 1, completed: 4 },
    { listingType: "farm", open: 1, active: 0, completed: 3 },
    { listingType: null, open: 0, active: 1, completed: 0 },
  ];
  const { routes } = await getJobStatistics(user);
  assert.deepEqual(routes, [
    { from: "FARMER", to: "MILL", open: 1, active: 0, completed: 3 },
    { from: "MILL", to: "STORAGE", open: 2, active: 1, completed: 4 },
    { from: "STORAGE", to: "EXPORTER", open: 0, active: 0, completed: 0 },
    { from: "EXPORTER", to: "IMPORTER", open: 0, active: 0, completed: 0 },
    { from: "IMPORTER", to: "RETAILER", open: 0, active: 0, completed: 0 },
    { from: null, to: null, open: 0, active: 1, completed: 0 },
  ]);
  assert.ok(jobStatsResponseSchema.safeParse({ routes }).success);

  held = ["FARMER"];
  await assert.rejects(getJobStatistics(user), { status: 403 });
});

test("participant totals count each held role and the wallets with none", async () => {
  participants.listDirectory = async () => [
    { address: "0x1" },
    { address: "0x2" },
    { address: "0x3" },
  ];
  const byAddress = {
    "0x1": ["FARMER"],
    "0x2": ["MILL", "STORAGE"],
    "0x3": [],
  };
  roles.readRoles = async (address) => byAddress[address];

  const stats = await getParticipantStatistics({ address: ADMIN });
  assert.equal(stats.total, 3);
  assert.equal(stats.withoutRole, 1);
  assert.deepEqual(
    stats.byRole.filter((entry) => entry.count > 0),
    [
      { role: "FARMER", count: 1 },
      { role: "MILL", count: 1 },
      { role: "STORAGE", count: 1 },
    ],
  );
  assert.equal(stats.byRole.length, 7);
  assert.ok(participantStatsResponseSchema.safeParse(stats).success);

  await assert.rejects(getParticipantStatistics(user), { status: 403 });
});
