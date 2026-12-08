import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { id } from "ethers";
import { stubModule, stubReader } from "../support/stubModule.js";
import { computeRecordHash } from "../../src/hashing/canonical.js";

const reader = stubReader();
const events = stubModule("db/repositories/batchEvent.repository.js", [
  "findByBatchId",
]);
stubModule("db/repositories/attachment.repository.js", [
  "findBySha256",
  "findInfo",
]);

const { EventNotFoundError, HashMismatchError, verifyRecordAgainstChain } =
  await import("../../src/hashing/verify.js");
const { verifyBatch } =
  await import("../../src/services/verification.service.js");

const TX = `0x${"1".repeat(64)}`;
const record = { harvest_date: "2026-10-01", location: "Jenin" };
const hash = computeRecordHash("farm", record);

const createdEvent = (overrides = {}) => ({
  name: "BatchCreated",
  topics: ["0x", id("NAB-2026-7K3Q")],
  args: { harvestDataHash: hash },
  ...overrides,
});
const mined = (...list) => ({ success: true, events: list });

beforeEach(() => {
  reader.getBatch = async () => ({ status: "Listed", stage: "Farm" });
  reader.getBatchHistory = async () => [];
  reader.decodeCustodyTx = async () => mined(createdEvent());
});

const verify = (decoded, rec = record, stage = "farm") =>
  verifyRecordAgainstChain(stage, TX, "NAB-2026-7K3Q", rec, decoded);

test("a matching record returns both hashes and the decoded tx", async () => {
  const decoded = mined(createdEvent());
  const result = await verify(decoded);
  assert.equal(result.onChainHash, hash.toLowerCase());
  assert.equal(result.computedHash, hash.toLowerCase());
  assert.equal(result.decoded, decoded);
});

test("the on-chain hash is compared without regard to letter case", async () => {
  const upper = `0x${hash.slice(2).toUpperCase()}`;
  const result = await verify(
    mined(createdEvent({ args: { harvestDataHash: upper } })),
  );
  assert.equal(result.onChainHash, hash.toLowerCase());
});

test("a missing or failed transaction is EventNotFoundError", async () => {
  for (const decoded of [null, { success: false, events: [createdEvent()] }]) {
    reader.decodeCustodyTx = async () => decoded;
    await assert.rejects(verify(undefined), EventNotFoundError);
  }
});

test("the transaction is read from the chain when not given", async () => {
  const seen = [];
  reader.decodeCustodyTx = async (txHash) => {
    seen.push(txHash);
    return mined(createdEvent());
  };
  await verify(undefined);
  assert.deepEqual(seen, [TX]);
});

test("an event for another batch or of another kind is EventNotFoundError", async () => {
  await assert.rejects(
    verify(mined(createdEvent({ topics: ["0x", id("JEN-2026-4MXP")] }))),
    (err) =>
      err instanceof EventNotFoundError &&
      err.batchId === "NAB-2026-7K3Q" &&
      err.txHash === TX,
  );
  await assert.rejects(
    verify(mined(createdEvent({ name: "BatchListed" }))),
    EventNotFoundError,
  );
});

test("a changed record is HashMismatchError with both hashes", async () => {
  const changed = { ...record, location: "Nablus" };
  await assert.rejects(
    verify(mined(createdEvent()), changed),
    (err) =>
      err instanceof HashMismatchError &&
      err.onChainHash === hash.toLowerCase() &&
      err.computedHash === computeRecordHash("farm", changed).toLowerCase(),
  );
});

test("an unknown stage throws before reading the chain", async () => {
  let reads = 0;
  reader.decodeCustodyTx = async () => {
    reads += 1;
  };
  await assert.rejects(verify(undefined, record, "nowhere"), /no on-chain/);
  assert.equal(reads, 0);
});

const row = (overrides = {}) => ({
  eventTxHash: TX,
  contractEvent: "BatchCreated",
  detailsType: "farm",
  payloadVersion: 1,
  recordedAt: new Date("2026-11-25T00:00:00Z"),
  details: record,
  ...overrides,
});

const statusOf = async (stored) => {
  events.findByBatchId = async () => [stored];
  const result = await verifyBatch("NAB-2026-7K3Q");
  return { overall: result.integrityStatus, ...result.events[0].integrity };
};

test("an unknown details type is unverifiable", async () => {
  const { overall, status, reason } = await statusOf(
    row({ detailsType: "mystery" }),
  );
  assert.equal(status, "unverifiable");
  assert.match(reason, /no hash field definition/);
  assert.equal(overall, "incomplete");
});

test("a payload version other than 1 is unverifiable", async () => {
  const { status, reason } = await statusOf(row({ payloadVersion: 2 }));
  assert.equal(status, "unverifiable");
  assert.match(reason, /unsupported payload version/);
});

test("a stored event name that does not fit the details type is metadata_mismatch", async () => {
  const { overall, status, expectedEvent } = await statusOf(
    row({ contractEvent: "BatchListed" }),
  );
  assert.equal(status, "metadata_mismatch");
  assert.equal(expectedEvent, "BatchCreated");
  assert.equal(overall, "mismatch");
});

test("a stored record whose event is not on chain is event_not_found_on_chain", async () => {
  reader.decodeCustodyTx = async () => null;
  const { overall, status } = await statusOf(row());
  assert.equal(status, "event_not_found_on_chain");
  assert.equal(overall, "incomplete");
});

const TX2 = `0x${"2".repeat(64)}`;
const ZERO = `0x${"0".repeat(64)}`;
const chainEvent = (name, args, txHash = TX, blockNumber = 1) => ({
  name,
  txHash,
  blockNumber,
  args,
});

test("a hashed chain step with no saved record makes the batch incomplete", async () => {
  reader.getBatchHistory = async () => [
    chainEvent("BatchCreated", { harvestDataHash: hash }),
    chainEvent("BatchClaimed", { intakeDataHash: hash }, TX2, 3),
  ];
  events.findByBatchId = async () => [row()];
  const result = await verifyBatch("NAB-2026-7K3Q");
  assert.equal(result.events[0].integrity.status, "verified");
  assert.equal(result.integrityStatus, "incomplete");
  assert.deepEqual(result.missingRecords, [
    { txHash: TX2, contractEvent: "BatchClaimed", blockNumber: 3 },
  ]);
});

test("chain steps without a data hash need no record", async () => {
  reader.getBatchHistory = async () => [
    chainEvent("BatchCreated", { harvestDataHash: hash }),
    chainEvent("BatchReserved", { reservedUntil: 9n }, TX2),
    chainEvent("BatchListed", { outgoingDataHash: ZERO }, TX2),
  ];
  events.findByBatchId = async () => [row()];
  const result = await verifyBatch("NAB-2026-7K3Q");
  assert.equal(result.integrityStatus, "verified");
  assert.deepEqual(result.missingRecords, []);
});

test("a mismatch outranks a missing record", async () => {
  reader.getBatchHistory = async () => [
    chainEvent("BatchCreated", { harvestDataHash: hash }),
    chainEvent("ReceiptConfirmed", { intakeDataHash: hash }, TX2),
  ];
  events.findByBatchId = async () => [row({ contractEvent: "BatchListed" })];
  const result = await verifyBatch("NAB-2026-7K3Q");
  assert.equal(result.integrityStatus, "mismatch");
  assert.equal(result.missingRecords.length, 1);
});

test("an unknown batch is a 404", async () => {
  reader.getBatch = async () => ({ status: "None", stage: "Farm" });
  await assert.rejects(verifyBatch("NAB-2026-7K3Q"), { status: 404 });
});
