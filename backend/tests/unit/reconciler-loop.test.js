import { test, afterEach, beforeEach, vi } from "vitest";
import assert from "node:assert/strict";
import { stubModule, stubReader } from "../support/stubModule.js";

stubReader();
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
const sweep = stubModule("services/reservationSweep.service.js", [
  "sweepReservations",
]);

const { startReconciler } =
  await import("../../src/services/reconcile.service.js");

const INTERVAL = 1_000;
const flush = () => new Promise((resolve) => setImmediate(resolve));

let runs;
let release;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  runs = 0;
  release = null;
  drafts.listPending = () => {
    runs += 1;
    return new Promise((resolve) => {
      release = () => resolve([]);
    });
  };
  sweep.sweepReservations = async () => ({ freed: 0 });
});

afterEach(() => {
  vi.useRealTimers();
});

const start = () => startReconciler({ intervalMs: INTERVAL, maxAgeMs: 1 });

test("the reconciler runs on each interval", async () => {
  const stop = start();
  assert.equal(runs, 0);
  vi.advanceTimersByTime(INTERVAL);
  assert.equal(runs, 1);
  release();
  await flush();
  vi.advanceTimersByTime(INTERVAL);
  assert.equal(runs, 2);
  release();
  await stop();
});

test("a tick is skipped while the previous run is still going", async () => {
  const stop = start();
  vi.advanceTimersByTime(INTERVAL);
  vi.advanceTimersByTime(INTERVAL);
  vi.advanceTimersByTime(INTERVAL);
  assert.equal(runs, 1);
  release();
  await flush();
  vi.advanceTimersByTime(INTERVAL);
  assert.equal(runs, 2);
  release();
  await stop();
});

test("stop waits for the run in progress", async () => {
  const stop = start();
  vi.advanceTimersByTime(INTERVAL);
  let stopped = false;
  const stopping = stop().then(() => {
    stopped = true;
  });
  await flush();
  assert.equal(stopped, false);
  release();
  await stopping;
  assert.equal(stopped, true);
});

test("no run starts after stop", async () => {
  const stop = start();
  await stop();
  vi.advanceTimersByTime(INTERVAL * 5);
  assert.equal(runs, 0);
});
