import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { stubModule, stubReader } from "../support/stubModule.js";
import { Status } from "../../src/chain/enums.js";

const reader = stubReader();
const events = stubModule("db/repositories/batchEvent.repository.js", [
  "findByBatchId",
]);

const { verifyBatches } =
  await import("../../src/services/verification.service.js");

beforeEach(() => {
  reader.getBatch = async (batchId) => ({
    status: batchId === "UNKNOWN" ? Status[0] : "Listed",
    stage: "Farm",
  });
  reader.getBatchHistory = async () => [];
  events.findByBatchId = async () => [];
});

test("each batch gets its integrity result, in the order asked", async () => {
  const { results } = await verifyBatches({ batchIds: ["B-1", "UNKNOWN"] });
  assert.deepEqual(results, [
    { batchId: "B-1", integrityStatus: "incomplete" },
    { batchId: "UNKNOWN", integrityStatus: "not_found" },
  ]);
});

test("the list needs one to fifty distinct batch IDs", async () => {
  for (const batchIds of [
    [],
    ["A", "A"],
    Array.from({ length: 51 }, (_, i) => `B${i}`),
  ]) {
    await assert.rejects(verifyBatches({ batchIds }), { status: 422 });
  }
});
