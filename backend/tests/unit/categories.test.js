import { test } from "vitest";
import assert from "node:assert/strict";
import {
  CATEGORY_LISTS,
  destinationMarketsSchema,
} from "../../src/validation/categories.js";
import { createBatchSchema } from "../../src/validation/batch.schemas.js";
import {
  exporterListingSchema,
  millListingSchema,
  storageListingSchema,
} from "../../src/validation/listing.schemas.js";
import { receiptSchemas } from "../../src/validation/receipt.schemas.js";
import {
  oilDeliverySchema,
  oilPickupSchema,
  oliveDeliverySchema,
  olivePickupSchema,
} from "../../src/validation/transporter.schemas.js";
import { profileDetailsSchemas } from "../../src/validation/participant.schemas.js";
import { categoriesResponseSchema } from "../../src/validation/response.schemas.js";
import {
  FARM_RECORD,
  MILL_LISTING,
  OIL_DELIVERY,
  OIL_PICKUP,
  OLIVE_DELIVERY,
  OLIVE_PICKUP,
  RECEIPTS,
  SHIPMENT_LISTING,
  STORAGE_LISTING,
} from "../support/records.js";
import { PROFILE_DETAILS } from "../support/profiles.js";

const TX = `0x${"a".repeat(64)}`;
const DESTINATION = {
  batchId: "NAB-2026-7K3Q",
  destinationAddress: `0x${"1".repeat(40)}`,
};

const FORMS = [
  [
    "farm",
    createBatchSchema,
    { txHash: TX, batchId: "NAB-2026-7K3Q", ...FARM_RECORD },
  ],
  ["mill listing", millListingSchema, { ...DESTINATION, ...MILL_LISTING }],
  [
    "storage listing",
    storageListingSchema,
    { ...DESTINATION, ...STORAGE_LISTING },
  ],
  [
    "exporter listing",
    exporterListingSchema,
    { ...DESTINATION, ...SHIPMENT_LISTING },
  ],
  ["mill receipt", receiptSchemas.Mill.schema, RECEIPTS.Mill],
  ["storage receipt", receiptSchemas.Storage.schema, RECEIPTS.Storage],
  ["retailer receipt", receiptSchemas.Retailer.schema, RECEIPTS.Retailer],
  ["olive pickup", olivePickupSchema, { txHash: TX, ...OLIVE_PICKUP }],
  ["oil pickup", oilPickupSchema, { txHash: TX, ...OIL_PICKUP }],
  ["olive delivery", oliveDeliverySchema, { txHash: TX, ...OLIVE_DELIVERY }],
  ["oil delivery", oilDeliverySchema, { txHash: TX, ...OIL_DELIVERY }],
];

test("every category field accepts each of its codes and nothing else", () => {
  let checked = 0;
  for (const [form, schema, record] of FORMS) {
    assert.ok(schema.safeParse(record).success, `${form} fixture is valid`);
    for (const [field, values] of Object.entries(CATEGORY_LISTS)) {
      if (!(field in record)) continue;
      for (const value of values) {
        assert.ok(
          schema.safeParse({ ...record, [field]: value }).success,
          `${form}: ${field} accepts ${value}`,
        );
      }
      for (const bad of ["Nablus Mill", values[0].toUpperCase(), "", " "]) {
        assert.equal(
          schema.safeParse({ ...record, [field]: bad }).success,
          false,
          `${form}: ${field} refuses ${JSON.stringify(bad)}`,
        );
      }
      checked += 1;
    }
  }
  assert.ok(checked >= 20, `checked ${checked} category fields`);
});

test("the farm record takes a governorate and a known olive variety", () => {
  const farm = { txHash: TX, batchId: "NAB-2026-7K3Q", ...FARM_RECORD };
  assert.ok(
    createBatchSchema.safeParse({ ...farm, location: "ramallah_al_bireh" })
      .success,
  );
  assert.equal(
    createBatchSchema.safeParse({ ...farm, location: "Jenin" }).success,
    false,
  );
  assert.ok(
    createBatchSchema.safeParse({ ...farm, olive_type: "other" }).success,
  );
});

test("destination markets are a list of distinct real country codes", () => {
  assert.ok(destinationMarketsSchema.safeParse(["JO", "SA", "DE"]).success);
  for (const bad of [
    [],
    ["jo"],
    ["Jordan"],
    ["JO", "JO"],
    ["XX"],
    ["ZZ"],
    ["EU"],
    "JO",
  ]) {
    assert.equal(
      destinationMarketsSchema.safeParse(bad).success,
      false,
      JSON.stringify(bad),
    );
  }
});

test("the retailer and exporter profiles use the categories", () => {
  assert.ok(
    profileDetailsSchemas.RETAILER.safeParse(PROFILE_DETAILS.RETAILER).success,
  );
  assert.equal(
    profileDetailsSchemas.RETAILER.safeParse({
      ...PROFILE_DETAILS.RETAILER,
      businessType: "Grocery",
    }).success,
    false,
  );
  assert.ok(
    profileDetailsSchemas.EXPORTER.safeParse(PROFILE_DETAILS.EXPORTER).success,
  );
  assert.equal(
    profileDetailsSchemas.EXPORTER.safeParse({
      ...PROFILE_DETAILS.EXPORTER,
      destinationMarkets: "Jordan",
    }).success,
    false,
  );
});

test("the categories answer lists every category with its codes", () => {
  const body = { categories: CATEGORY_LISTS };
  assert.ok(categoriesResponseSchema.safeParse(body).success);
  assert.deepEqual(Object.keys(CATEGORY_LISTS).sort(), [
    "arrival_condition",
    "businessType",
    "cultivation_method",
    "delay_reason",
    "extraction_method",
    "harvesting_method",
    "irrigation_method",
    "location",
    "oil_condition",
    "oil_quality",
    "olive_condition",
    "olive_quality",
    "olive_type",
    "packaging_condition",
    "pickup_condition",
    "product_condition",
  ]);
  for (const values of Object.values(CATEGORY_LISTS)) {
    assert.equal(new Set(values).size, values.length);
    assert.ok(values.every((value) => /^[a-z0-9_]+$/.test(value)));
  }
});
