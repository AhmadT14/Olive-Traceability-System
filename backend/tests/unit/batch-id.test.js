import { test } from "vitest";
import assert from "node:assert/strict";
import { batchIdSchema } from "../../src/validation/common.schemas.js";
import { parseBatchId } from "../../src/validation/parse.js";

test("a batch id has a place code, a year and four readable characters", () => {
  for (const id of ["NAB-2026-7K3Q", "OLV-2025-ZZ22", "JEN-2026-AHNP"]) {
    assert.equal(batchIdSchema.parse(id), id);
  }
  assert.equal(batchIdSchema.parse("  NAB-2026-7K3Q "), "NAB-2026-7K3Q");
});

test("a batch id typed in lower case is read in capitals", () => {
  assert.equal(batchIdSchema.parse("nab-2026-7k3q"), "NAB-2026-7K3Q");
  assert.equal(batchIdSchema.parse(" Nab-2026-7k3Q"), "NAB-2026-7K3Q");
  assert.equal(parseBatchId("jen-2026-4mxp"), "JEN-2026-4MXP");
});

test("any other batch id is rejected", () => {
  for (const id of [
    "",
    "B1",
    "DEMO-01",
    "nab-2026-7k0q",
    "nab-2026-7kiq",
    "NA-2026-7K3Q",
    "NABL-2026-7K3Q",
    "NAB-26-7K3Q",
    "NAB-2026-7K3",
    "NAB-2026-7K3QX",
    "NAB-2026-7K0Q",
    "NAB-2026-7K1Q",
    "NAB-2026-7KOQ",
    "NAB-2026-7KIQ",
    "NAB_2026_7K3Q",
  ]) {
    assert.equal(batchIdSchema.safeParse(id).success, false, id);
  }
});

test("a malformed batch id in a path is a 400", () => {
  assert.throws(() => parseBatchId("DEMO-01"), {
    status: 400,
    message: "invalid batch id",
  });
  assert.equal(parseBatchId("NAB-2026-7K3Q"), "NAB-2026-7K3Q");
});
