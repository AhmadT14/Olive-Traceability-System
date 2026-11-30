import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { stubModule, stubReader } from "../support/stubModule.js";

const reader = stubReader();
const eventsRepo = stubModule("db/repositories/batchEvent.repository.js", [
  "searchFarmRecords",
  "countFarmRecords",
]);
const { searchBatches } = await import("../../src/services/search.service.js");
const { batchSearchResponseSchema } =
  await import("../../src/validation/response.schemas.js");
const { parseBatchSearchQuery } = await import("../../src/validation/parse.js");

const FARMER = "0xbbbb000000000000000000000000000000000002";
const row = (batchId, details = {}) => ({
  batchId,
  details: { olive_type: "Nabali", harvest_date: "2026-10-01", ...details },
  recordedAt: new Date("2026-11-20T10:00:00Z"),
  farmer: FARMER,
  farmName: "Olive Grove",
});
const STAGES = { A: "Farm", B: "Mill", C: "Mill", D: "Farm" };

let asked;
let counted;
let chainReads;
beforeEach(() => {
  asked = [];
  chainReads = [];
  reader.getBatch = async (batchId) => {
    chainReads.push(batchId);
    return batchId === "GONE"
      ? { status: "None", stage: "Farm" }
      : { status: "Listed", stage: STAGES[batchId] };
  };
  eventsRepo.searchFarmRecords = async (filters) => {
    asked.push(filters);
    return ["A", "B", "C", "D"].map((id) => row(id));
  };
  counted = [];
  eventsRepo.countFarmRecords = async (filters) => {
    counted.push(filters);
    return 7;
  };
});

test("search without a stage pages in SQL and reads only that page", async () => {
  eventsRepo.searchFarmRecords = async (filters) => {
    asked.push(filters);
    return [row("B", { quantity: 1200 }), row("GONE")];
  };
  const result = await searchBatches({
    query: "  nab ",
    harvestFrom: "2026-09-01",
    limit: "2",
    offset: "4",
  });
  assert.deepEqual(asked, [
    {
      query: "nab",
      harvestFrom: "2026-09-01",
      harvestTo: undefined,
      limit: 2,
      offset: 4,
    },
  ]);
  assert.deepEqual(chainReads, ["B", "GONE"]);
  assert.deepEqual(result.batches, [
    {
      batchId: "B",
      farmer: { address: FARMER, name: "Olive Grove" },
      oliveType: "Nabali",
      harvestDate: "2026-10-01",
      quantity: 1200,
      stage: "Mill",
      status: "Listed",
      recordedAt: new Date("2026-11-20T10:00:00Z"),
    },
  ]);
  assert.equal(result.total, 7);
  assert.deepEqual(counted, [
    { query: "nab", harvestFrom: "2026-09-01", harvestTo: undefined },
  ]);
  assert.ok(batchSearchResponseSchema.safeParse(result).success);
});

test("search by stage filters on the chain stage, then pages", async () => {
  const { batches, total } = await searchBatches({
    stage: "Mill",
    limit: "1",
    offset: "1",
  });
  assert.equal(total, 2);
  assert.deepEqual(counted, []);
  assert.deepEqual(asked, [
    { query: undefined, harvestFrom: undefined, harvestTo: undefined },
  ]);
  assert.deepEqual(chainReads, ["A", "B", "C", "D"]);
  assert.deepEqual(
    batches.map((batch) => batch.batchId),
    ["C"],
  );
});

test("search input is validated", () => {
  for (const bad of [
    { stage: "Orchard" },
    { harvestFrom: "1/10/2026" },
    { harvestTo: "2026-02-30" },
    { query: "x".repeat(101) },
  ]) {
    assert.throws(() => parseBatchSearchQuery(bad), { status: 400 });
  }
  assert.deepEqual(parseBatchSearchQuery({ query: "   " }), {
    query: undefined,
    stage: undefined,
    harvestFrom: undefined,
    harvestTo: undefined,
  });
});

test("a chain failure during search becomes a 500", async () => {
  reader.getBatch = async () => {
    throw new Error("rpc down");
  };
  await assert.rejects(searchBatches({}), {
    status: 500,
    message: "batch search failed",
  });
});
