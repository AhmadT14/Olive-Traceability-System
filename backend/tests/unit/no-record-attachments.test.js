import { test } from "vitest";
import assert from "node:assert/strict";
import { computeRecordHash } from "../../src/hashing/canonical.js";
import { HASH_FIELDS } from "../../src/hashing/fields.js";
import {
  createBatchSchema,
  farmPreparationSchema,
} from "../../src/validation/batch.schemas.js";
import * as listings from "../../src/validation/listing.schemas.js";
import { receiptSchemas } from "../../src/validation/receipt.schemas.js";
import * as transport from "../../src/validation/transporter.schemas.js";

const FILE = { name: "lab.pdf", sha256: "a".repeat(64) };

test("a file list does not change any record hash", () => {
  for (const stage of Object.keys(HASH_FIELDS)) {
    assert.equal(
      computeRecordHash(stage, { attachments: [FILE] }),
      computeRecordHash(stage, {}),
      stage,
    );
  }
});

test("no record schema takes a file list", () => {
  const schemas = {
    createBatchSchema,
    farmPreparationSchema,
    ...listings,
    ...transport,
  };
  for (const [stage, { schema }] of Object.entries(receiptSchemas)) {
    schemas[`receipt ${stage}`] = schema;
  }
  for (const [name, schema] of Object.entries(schemas)) {
    if (!schema?.shape) continue;
    assert.equal(schema.shape.attachments, undefined, name);
  }
});
