import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { id } from "ethers";
import { stubModule, stubReader } from "../support/stubModule.js";
import { participantEventsResponseSchema } from "../../src/validation/response.schemas.js";

const reader = stubReader();
const batches = stubModule("db/repositories/batch.repository.js", ["listIds"]);
const verification = stubModule("services/verification.service.js", [
  "verifyBatch",
]);

const { listParticipantEvents } =
  await import("../../src/services/participantEvents.service.js");

const ADMIN = { address: "0xaaaa000000000000000000000000000000000001" };
const MILL = "0xbbbb000000000000000000000000000000000002";
const tx = (n) => `0x${String(n).padStart(64, "0")}`;
const event = (batchId, name, blockNumber) => ({
  name,
  txHash: tx(blockNumber),
  blockNumber,
  logIndex: 0,
  batchTopic: id(batchId).toLowerCase(),
  args: {},
  blockTime: new Date(Date.UTC(2026, 10, 1, 0, blockNumber)),
});

let verified;

beforeEach(() => {
  verified = [];
  reader.hasAdminRole = async () => true;
  reader.getEventsByActor = async () => [
    event("B-2", "BatchListed", 30),
    event("UNSAVED", "ReceiptConfirmed", 25),
    event("B-1", "ReceiptConfirmed", 20),
  ];
  batches.listIds = async () => [{ batchId: "B-1" }, { batchId: "B-2" }];
  verification.verifyBatch = async (batchId) => {
    verified.push(batchId);
    return {
      events:
        batchId === "B-1"
          ? [
              {
                txHash: tx(20),
                recordedAt: "2026-11-01T00:20:00.000Z",
                integrity: { status: "hash_mismatch" },
              },
            ]
          : [],
    };
  };
});

test("lists the wallet's steps on saved batches with their integrity", async () => {
  const body = await listParticipantEvents(ADMIN, MILL, {});
  assert.ok(participantEventsResponseSchema.safeParse(body).success);
  assert.deepEqual(body.events, [
    {
      batchId: "B-2",
      eventName: "BatchListed",
      txHash: tx(30),
      blockNumber: 30,
      at: "2026-11-01T00:30:00.000Z",
      recordedAt: null,
      integrity: null,
    },
    {
      batchId: "B-1",
      eventName: "ReceiptConfirmed",
      txHash: tx(20),
      blockNumber: 20,
      at: "2026-11-01T00:20:00.000Z",
      recordedAt: "2026-11-01T00:20:00.000Z",
      integrity: "hash_mismatch",
    },
  ]);
});

test("only the batches on the asked page are verified", async () => {
  const body = await listParticipantEvents(ADMIN, MILL, {
    limit: "1",
    offset: "1",
  });
  assert.deepEqual(
    body.events.map((e) => e.batchId),
    ["B-1"],
  );
  assert.equal(body.total, 2);
  assert.deepEqual(verified, ["B-1"]);
});

test("only an admin can read it", async () => {
  reader.hasAdminRole = async () => false;
  await assert.rejects(listParticipantEvents(ADMIN, MILL, {}), {
    status: 403,
  });
});

test("a bad wallet address is a 400", async () => {
  await assert.rejects(listParticipantEvents(ADMIN, "0x12", {}), {
    status: 400,
  });
});
