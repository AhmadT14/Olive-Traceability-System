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
    status: batchId === "QAL-2026-8NZB" ? Status[0] : "Listed",
    stage: "Farm",
  });
  reader.getBatchHistory = async () => [];
  events.findByBatchId = async () => [];
});

test("each batch gets its integrity result, in the order asked", async () => {
  const { results } = await verifyBatches({
    batchIds: ["RAM-2026-5TQV", "QAL-2026-8NZB"],
  });
  assert.deepEqual(results, [
    { batchId: "RAM-2026-5TQV", integrityStatus: "incomplete" },
    { batchId: "QAL-2026-8NZB", integrityStatus: "not_found" },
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
