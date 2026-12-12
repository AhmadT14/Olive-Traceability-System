import { test } from "vitest";
import assert from "node:assert/strict";
import {
  createBatchSchema,
  farmPreparationSchema,
} from "../../src/validation/batch.schemas.js";
import { updateProfileSchema } from "../../src/validation/participant.schemas.js";
import { FARM_RECORD } from "../support/records.js";

const SAVE = {
  txHash: `0x${"a".repeat(64)}`,
  batchId: "NAB-2026-7K3Q",
  ...FARM_RECORD,
};
const PREPARE = {
  batchId: "NAB-2026-7K3Q",
  destinationAddress: `0x${"1".repeat(40)}`,
  ...FARM_RECORD,
};
const PLACE = {
  location_name: "Burqin",
  latitude: 32.4597,
  longitude: 35.2722,
};

const errorPaths = (schema, body) => {
  const result = schema.safeParse(body);
  assert.equal(result.success, false);
  return result.error.issues.map((issue) => issue.path.join("."));
};

for (const [name, schema, body] of [
  ["save", createBatchSchema, SAVE],
  ["prepare", farmPreparationSchema, PREPARE],
]) {
  test(`farm ${name} keeps the place name and coordinates`, () => {
    const parsed = schema.parse({
      ...body,
      ...PLACE,
      location_name: "  Burqin ",
    });
    assert.equal(parsed.location, "jenin");
    assert.equal(parsed.location_name, "Burqin");
    assert.equal(parsed.latitude, 32.4597);
    assert.equal(parsed.longitude, 35.2722);
  });

  test(`farm ${name} works without the place fields`, () => {
    const parsed = schema.parse(body);
    assert.equal("location_name" in parsed, false);
    assert.equal("latitude" in parsed, false);
    assert.equal("longitude" in parsed, false);
  });

  test(`farm ${name} needs latitude and longitude together`, () => {
    assert.deepEqual(errorPaths(schema, { ...body, latitude: 32.4597 }), [
      "longitude",
    ]);
    assert.deepEqual(errorPaths(schema, { ...body, longitude: 35.2722 }), [
      "latitude",
    ]);
  });

  test(`farm ${name} refuses bad place values`, () => {
    for (const [field, value] of [
      ["latitude", 90.5],
      ["latitude", -91],
      ["latitude", "32.4597"],
      ["latitude", 32.1234567],
      ["longitude", 180.1],
      ["longitude", -181],
      ["longitude", 35.12345678],
      ["location_name", "   "],
      ["location_name", "x".repeat(256)],
    ]) {
      assert.deepEqual(
        errorPaths(schema, { ...body, ...PLACE, [field]: value }),
        [field],
        `${field} ${value}`,
      );
    }
  });

  test(`farm ${name} still takes only a governorate in location`, () => {
    assert.deepEqual(
      errorPaths(schema, {
        ...body,
        ...PLACE,
        location: "Burqin, Jenin (32.4597, 35.2722)",
      }),
      ["location"],
    );
  });
}

test("farm coordinates accept the edges and six decimals", () => {
  for (const [latitude, longitude] of [
    [90, 180],
    [-90, -180],
    [0, 0],
    [31.123456, 34.654321],
  ]) {
    assert.equal(
      createBatchSchema.safeParse({ ...SAVE, latitude, longitude }).success,
      true,
      `${latitude} ${longitude}`,
    );
  }
});

test("a profile edit takes coordinates together and can clear them", () => {
  const ok = (body) => updateProfileSchema.safeParse(body).success;
  assert.ok(ok({ latitude: 31.9038, longitude: 35.2034 }));
  assert.ok(ok({ location: "Ramallah", latitude: 31.9, longitude: 35.2 }));
  assert.ok(ok({ latitude: null, longitude: null }));
  assert.deepEqual(errorPaths(updateProfileSchema, { latitude: 31.9 }), [
    "longitude",
  ]);
  assert.deepEqual(errorPaths(updateProfileSchema, { longitude: 35.2 }), [
    "latitude",
  ]);
  assert.deepEqual(
    errorPaths(updateProfileSchema, { latitude: 31.9, longitude: null }),
    ["longitude"],
  );
  assert.deepEqual(
    errorPaths(updateProfileSchema, { latitude: 91, longitude: 35.2 }),
    ["latitude"],
  );
  assert.deepEqual(
    errorPaths(updateProfileSchema, { latitude: 31.9, longitude: "35.2" }),
    ["longitude"],
  );
});
