import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { id } from "ethers";
import { stubModule, stubReader } from "../support/stubModule.js";
import { computeRecordHash } from "../../src/hashing/canonical.js";
import { verificationResponseSchema } from "../../src/validation/response.schemas.js";

const reader = stubReader();
const events = stubModule("db/repositories/batchEvent.repository.js", [
  "findByBatchId",
]);
const files = stubModule("db/repositories/attachment.repository.js", [
  "findBySha256",
  "findInfo",
]);

const { verifyBatch } =
  await import("../../src/services/verification.service.js");

const TX = `0x${"1".repeat(64)}`;
const BYTES = Buffer.from("%PDF-lab report");
const SHA = createHash("sha256").update(BYTES).digest("hex");

const row = (details) => ({
  eventTxHash: TX,
  contractEvent: "BatchCreated",
  detailsType: "farm",
  payloadVersion: 1,
  recordedAt: new Date("2026-11-25T00:00:00Z"),
  details,
});

let record;
let stored;
let reads;
beforeEach(() => {
  record = { attachments: [{ name: "lab.pdf", sha256: SHA }] };
  stored = { [SHA]: BYTES };
  reads = [];
  reader.getBatch = async () => ({ status: "Listed", stage: "Farm" });
  reader.getBatchHistory = async () => [];
  reader.decodeCustodyTx = async () => ({
    success: true,
    events: [
      {
        name: "BatchCreated",
        topics: ["0x", id("NAB-2026-7K3Q")],
        args: { harvestDataHash: computeRecordHash("farm", record) },
      },
    ],
  });
  events.findByBatchId = async () => [row(record)];
  files.findBySha256 = async (sha256) => {
    reads.push(sha256);
    return stored[sha256] ? [{ sha256, bytes: stored[sha256] }] : [];
  };
});

const run = async () => {
  const result = await verifyBatch("NAB-2026-7K3Q");
  return {
    overall: result.integrityStatus,
    status: result.events[0].integrity.status,
    list: result.events[0].attachments,
    result,
  };
};

test("a stored file with the right bytes is verified", async () => {
  const { overall, status, list, result } = await run();
  assert.equal(overall, "verified");
  assert.equal(status, "verified");
  assert.deepEqual(list, [
    { name: "lab.pdf", sha256: SHA, status: "verified" },
  ]);
  const { events: shape } = verificationResponseSchema.shape;
  assert.ok(shape.safeParse(result.events).success);
});

test("changed bytes are a mismatch even though the record verifies", async () => {
  stored[SHA] = Buffer.from("%PDF-changed");
  const { overall, status, list } = await run();
  assert.equal(status, "verified");
  assert.equal(list[0].status, "mismatch");
  assert.equal(overall, "mismatch");
});

test("a missing file makes the batch incomplete", async () => {
  stored = {};
  const { overall, list } = await run();
  assert.equal(list[0].status, "missing");
  assert.equal(overall, "incomplete");
});

test("a record without attachments has an empty list", async () => {
  record = {};
  const { overall, list } = await run();
  assert.deepEqual(list, []);
  assert.equal(overall, "verified");
  assert.deepEqual(reads, []);
});

test("a file used by several records is read once", async () => {
  events.findByBatchId = async () => [row(record), row(record)];
  await run();
  assert.deepEqual(reads, [SHA]);
});

test("a malformed stored list does not fail the check", async () => {
  for (const attachments of ["x", [null], [{ name: 5 }]]) {
    events.findByBatchId = async () => [row({ attachments })];
    const { overall, status } = await run();
    assert.equal(status, "hash_mismatch");
    assert.equal(overall, "mismatch");
  }
  assert.deepEqual(reads, []);
});

test("a failed file lookup is a 500", async () => {
  files.findBySha256 = async () => {
    throw new Error("db down");
  };
  await assert.rejects(verifyBatch("NAB-2026-7K3Q"), { status: 500 });
});
