import { test, beforeEach, vi } from "vitest";
import assert from "node:assert/strict";
import { stubModule, stubReader } from "../support/stubModule.js";

const reader = stubReader();
const jobs = stubModule("db/repositories/transporterJob.repository.js", [
  "listReserved",
  "findById",
  "releaseReservation",
]);
const drafts = stubModule("db/repositories/pendingSave.repository.js", [
  "listPending",
  "resolve",
  "findByTxHash",
]);
stubModule("db/repositories/batchEvent.repository.js", ["existsByTxHash"]);
stubModule("services/batch.service.js", [
  "writeFarmBatch",
  "writeListing",
  "writeMillIntake",
]);
stubModule("services/transporter.service.js", ["writeClaim", "writeHandover"]);
stubModule("services/receipt.service.js", ["writeReceipt"]);
stubModule("services/reconcilerStatus.js", [], {
  reconcilerStatus: {
    succeeded: (...args) => statusCalls.push(["succeeded", ...args]),
    failed: (...args) => statusCalls.push(["failed", ...args]),
    freed: (...args) => statusCalls.push(["freed", ...args]),
    start: () => {},
  },
});

const { sweepReservations } =
  await import("../../src/services/reservationSweep.service.js");
const { runReconciler } =
  await import("../../src/services/reconcile.service.js");

const FARM = "0xbbbb000000000000000000000000000000000002";
const MILL = "0xcccc000000000000000000000000000000000003";
const T1 = "0xaaaa000000000000000000000000000000000001";
const T2 = "0xdddd000000000000000000000000000000000004";

const job = (id, overrides = {}) => ({
  id,
  status: "reserved",
  batchId: `B${id}`,
  sourceParty: FARM,
  transporter: T1,
  ...overrides,
});

let statusCalls;
let released;
let reserved;
let batches;
beforeEach(() => {
  statusCalls = [];
  released = [];
  reserved = [job(1)];
  batches = { B1: { status: "Listed", custodian: FARM } };
  jobs.listReserved = async () =>
    reserved.map((row) => ({
      id: row.id,
      batchId: row.batchId,
      transporter: row.transporter,
    }));
  jobs.findById = async (id) => reserved.find((row) => row.id === id) ?? null;
  jobs.releaseReservation = async (...args) => {
    released.push(args);
    return [{ id: args[0] }];
  };
  reader.getBatch = async (batchId) => {
    if (!batches[batchId]) throw new Error("rpc down");
    return batches[batchId];
  };
  drafts.listPending = async () => [];
});

test("frees a reserved job whose batch is listed on chain by its source", async () => {
  batches.B1.custodian = FARM.toUpperCase().replace("0X", "0x");
  assert.deepEqual(await sweepReservations(), { freed: 1, error: null });
  assert.deepEqual(released, [[1, T1]]);
});

test("leaves a job whose reservation still holds or whose batch was claimed", async () => {
  for (const status of ["Reserved", "Created", "PendingHandover"]) {
    batches.B1 = { status, custodian: FARM };
    assert.deepEqual(await sweepReservations(), { freed: 0, error: null });
  }
  assert.deepEqual(released, []);
});

test("leaves an old job whose batch is now listed by another facility", async () => {
  batches.B1 = { status: "Listed", custodian: MILL };
  assert.equal((await sweepReservations()).freed, 0);
  assert.deepEqual(released, []);
});

test("leaves a job that no longer exists", async () => {
  jobs.findById = async () => null;
  assert.deepEqual(await sweepReservations(), { freed: 0, error: null });
  assert.deepEqual(released, []);
});

test("reads the job row only when its batch is listed", async () => {
  batches.B1 = { status: "Reserved", custodian: FARM };
  jobs.findById = async () => {
    throw new Error("not expected");
  };
  assert.deepEqual(await sweepReservations(), { freed: 0, error: null });
});

test("does not count a job that changed meanwhile", async () => {
  jobs.releaseReservation = async () => [];
  assert.equal((await sweepReservations()).freed, 0);
});

test("one job that cannot be read does not stop the others", async () => {
  reserved = [job(2), job(1), job(3, { transporter: T2 })];
  batches.B3 = { status: "Listed", custodian: FARM };
  const { freed, error } = await sweepReservations();
  assert.equal(freed, 2);
  assert.equal(error.message, "rpc down");
  assert.deepEqual(released, [
    [1, T1],
    [3, T2],
  ]);
});

test("a reconciler run settles drafts and sweeps reservations", async () => {
  await runReconciler({ maxAgeMs: 1 });
  assert.deepEqual(statusCalls, [
    ["freed", 1],
    ["succeeded", { confirmed: 0, failed: 0, pending: 0 }],
  ]);
});

test("a failed sweep is reported and keeps the draft counts", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  jobs.listReserved = async () => {
    throw new Error("db down");
  };
  await runReconciler({ maxAgeMs: 1 });
  assert.equal(statusCalls.length, 1);
  const [name, err, counts] = statusCalls[0];
  assert.equal(name, "failed");
  assert.equal(err.message, "db down");
  assert.deepEqual(counts, { confirmed: 0, failed: 0, pending: 0 });
  vi.restoreAllMocks();
});

test("failed drafts do not stop the sweep", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  drafts.listPending = async () => {
    throw new Error("drafts down");
  };
  await runReconciler({ maxAgeMs: 1 });
  assert.deepEqual(released, [[1, T1]]);
  assert.deepEqual(
    statusCalls.map(([name]) => name),
    ["freed", "failed"],
  );
  assert.equal(statusCalls[1][1].message, "drafts down");
  vi.restoreAllMocks();
});
