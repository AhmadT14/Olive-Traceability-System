import { test } from "vitest";
import assert from "node:assert/strict";
import {
  canonicalValues,
  computeRecordHash,
} from "../../src/hashing/canonical.js";
import { HASH_FIELDS } from "../../src/hashing/fields.js";
import {
  createBatchSchema,
  farmPreparationSchema,
} from "../../src/validation/batch.schemas.js";
import { attachmentsSchema } from "../../src/validation/common.schemas.js";
import * as listings from "../../src/validation/listing.schemas.js";
import { receiptSchemas } from "../../src/validation/receipt.schemas.js";
import * as transport from "../../src/validation/transporter.schemas.js";

const A = { name: "lab.pdf", sha256: "a".repeat(64) };
const B = { name: "photo.jpg", sha256: "b".repeat(64) };

test("a record without attachments keeps its old hash in every stage", () => {
  for (const [stage, fields] of Object.entries(HASH_FIELDS)) {
    const plain = computeRecordHash(stage, {});
    assert.equal(canonicalValues(stage, {}).length, fields.length);
    for (const attachments of [undefined, null, []]) {
      assert.equal(computeRecordHash(stage, { attachments }), plain);
    }
    assert.notEqual(computeRecordHash(stage, { attachments: [A] }), plain);
  }
});

test("the hash changes with a file's content, its name, or the list", () => {
  const hash = (attachments) => computeRecordHash("farm", { attachments });
  const hashes = [
    [A],
    [B],
    [A, B],
    [{ ...A, name: "other.pdf" }],
    [{ ...A, sha256: B.sha256 }],
  ].map(hash);
  assert.equal(new Set(hashes).size, hashes.length);
});

test("the order, letter case and padding do not change the hash", () => {
  assert.equal(
    computeRecordHash("farm", { attachments: [A, B] }),
    computeRecordHash("farm", {
      attachments: [B, { name: " lab.pdf ", sha256: A.sha256.toUpperCase() }],
    }),
  );
});

test("a damaged stored list hashes differently instead of throwing", () => {
  const plain = computeRecordHash("farm", {});
  for (const attachments of ["x", 5, {}, [null], ["x"], [{}]]) {
    assert.notEqual(computeRecordHash("farm", { attachments }), plain);
  }
});

test("the schema trims names, lower-cases hashes and refuses bad lists", () => {
  assert.deepEqual(
    attachmentsSchema.parse([
      { name: " lab.pdf ", sha256: "A".repeat(64), extra: 1 },
    ]),
    [A],
  );
  assert.deepEqual(attachmentsSchema.parse([]), []);
  assert.equal(attachmentsSchema.parse(undefined), undefined);

  const many = (count) =>
    Array.from({ length: count }, (_, i) => ({
      name: "f",
      sha256: i.toString(16).padStart(64, "0"),
    }));
  assert.ok(attachmentsSchema.safeParse(many(10)).success);
  for (const bad of [
    "x",
    [null],
    [{ name: "lab.pdf" }],
    [{ ...A, name: " " }],
    [{ ...A, name: "x".repeat(256) }],
    [{ ...A, sha256: `0x${"a".repeat(64)}` }],
    [{ ...A, sha256: "a".repeat(63) }],
    [A, { name: "copy.pdf", sha256: A.sha256.toUpperCase() }],
    many(11),
  ]) {
    assert.equal(attachmentsSchema.safeParse(bad).success, false);
  }
});

test("every record schema accepts attachments", () => {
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
    assert.ok(schema.shape.attachments, name);
    assert.deepEqual(
      schema.pick({ attachments: true }).parse({ attachments: [A] }),
      { attachments: [A] },
      name,
    );
  }
});
