import { test } from "vitest";
import assert from "node:assert/strict";
import {
  CATEGORIES,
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
import {
  profileDetailsSchemaForRoles,
  profileDetailsSchemas,
} from "../../src/validation/participant.schemas.js";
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
  [
    "mill listing",
    millListingSchema,
    { ...DESTINATION, ...MILL_LISTING, packaging_type: "tin_16l" },
  ],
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
  [
    "delayed delivery",
    oliveDeliverySchema,
    {
      txHash: TX,
      ...OLIVE_DELIVERY,
      delay_minutes: 30,
      delay_reason: "checkpoint",
      delay_location: "huwwara",
    },
  ],
];

const codes = (field) => CATEGORIES[field].values.map((value) => value.code);

const withValue = (record, field, value) => {
  const changed = { ...record, [field]: value };
  if (field === "delay_reason" && value !== "checkpoint") {
    delete changed.delay_location;
    changed.delay_place = "Sinjil road";
  }
  return changed;
};

const withCode = (record, field, code) => {
  const { otherField } = CATEGORIES[field];
  const changed = withValue(record, field, code);
  return code === "other"
    ? { ...changed, [otherField]: "typed by the user" }
    : changed;
};

const issuePaths = (schema, body) => {
  const result = schema.safeParse(body);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join("."));
};

test("every category field accepts each of its codes and nothing else", () => {
  const seen = new Set();
  for (const [form, schema, record] of FORMS) {
    assert.ok(schema.safeParse(record).success, `${form} fixture is valid`);
    for (const field of Object.keys(CATEGORIES)) {
      if (!(field in record)) continue;
      for (const code of codes(field)) {
        assert.ok(
          schema.safeParse(withCode(record, field, code)).success,
          `${form}: ${field} accepts ${code}`,
        );
      }
      for (const bad of [
        "Nablus Mill",
        codes(field)[0].toUpperCase(),
        "",
        " ",
      ]) {
        assert.equal(
          schema.safeParse(withValue(record, field, bad)).success,
          false,
          `${form}: ${field} refuses ${JSON.stringify(bad)}`,
        );
      }
      seen.add(field);
    }
  }
  const recordFields = Object.keys(CATEGORIES).filter(
    (field) => !["businessType", "destinationMarkets"].includes(field),
  );
  assert.deepEqual([...seen].sort(), recordFields.sort());
});

test("an other value needs its own text, and only an other value takes it", () => {
  let checked = 0;
  for (const [form, schema, record] of FORMS) {
    for (const [field, { otherField }] of Object.entries(CATEGORIES)) {
      if (!otherField || !(field in record)) continue;
      assert.deepEqual(
        issuePaths(schema, withValue(record, field, "other")),
        [otherField],
        `${form}: other without text`,
      );
      assert.deepEqual(
        issuePaths(schema, {
          ...withValue(record, field, "other"),
          [otherField]: "  ",
        }),
        [otherField],
        `${form}: other with blank text`,
      );
      assert.deepEqual(
        issuePaths(schema, { ...record, [otherField]: "typed" }),
        [otherField],
        `${form}: text without other`,
      );
      const parsed = schema.parse({
        ...withValue(record, field, "other"),
        [otherField]: "  Shami ",
      });
      assert.equal(parsed[otherField], "Shami");
      checked += 1;
    }
  }
  assert.equal(checked, 8);
});

test("the farm location is free text, kept as sent", () => {
  const farm = { txHash: TX, batchId: "NAB-2026-7K3Q", ...FARM_RECORD };
  for (const location of [
    "Burqin, Jenin",
    "برقين",
    " Jenin ",
    "x".repeat(255),
  ]) {
    assert.equal(
      createBatchSchema.parse({ ...farm, location }).location,
      location,
    );
  }
  for (const location of ["", "   ", "x".repeat(256), 5]) {
    assert.equal(
      createBatchSchema.safeParse({ ...farm, location }).success,
      false,
      JSON.stringify(location),
    );
  }
  assert.equal("location" in CATEGORIES, false);
});

test("destination markets are a list of distinct markets", () => {
  assert.ok(destinationMarketsSchema.safeParse(["jordan", "gulf"]).success);
  for (const bad of [[], ["JO"], ["Jordan"], ["jordan", "jordan"], "jordan"]) {
    assert.equal(
      destinationMarketsSchema.safeParse(bad).success,
      false,
      JSON.stringify(bad),
    );
  }
});

test("the retailer and exporter profiles use the categories and their other text", () => {
  const { EXPORTER, RETAILER } = PROFILE_DETAILS;
  assert.ok(profileDetailsSchemas.RETAILER.safeParse(RETAILER).success);
  assert.ok(profileDetailsSchemas.EXPORTER.safeParse(EXPORTER).success);
  assert.deepEqual(
    issuePaths(profileDetailsSchemas.RETAILER, {
      ...RETAILER,
      businessType: "Grocery",
    }),
    ["businessType"],
  );
  assert.deepEqual(
    issuePaths(profileDetailsSchemas.EXPORTER, {
      ...EXPORTER,
      destinationMarkets: "Jordan",
    }),
    ["destinationMarkets"],
  );

  const both = profileDetailsSchemaForRoles(["EXPORTER", "RETAILER"]);
  const details = { ...EXPORTER, ...RETAILER };
  assert.ok(both.safeParse(details).success);
  assert.deepEqual(
    issuePaths(both, {
      ...details,
      destinationMarkets: ["jordan", "other"],
      businessType: "other",
    }),
    ["destinationMarketsOther", "businessTypeOther"],
  );
  assert.ok(
    both.safeParse({
      ...details,
      destinationMarkets: ["jordan", "other"],
      destinationMarketsOther: "Turkey",
      businessType: "other",
      businessTypeOther: "Farm shop",
    }).success,
  );
  assert.deepEqual(
    issuePaths(profileDetailsSchemaForRoles(["RETAILER"]), {
      ...RETAILER,
      businessTypeOther: "Farm shop",
    }),
    ["businessTypeOther"],
  );
});

test("the categories answer lists every category with labels", () => {
  assert.ok(
    categoriesResponseSchema.safeParse({ categories: CATEGORIES }).success,
  );
  assert.deepEqual(Object.keys(CATEGORIES).sort(), [
    "arrival_condition",
    "businessType",
    "cultivation_method",
    "delay_location",
    "delay_reason",
    "destinationMarkets",
    "extraction_method",
    "harvesting_method",
    "irrigation_method",
    "oil_condition",
    "oil_quality",
    "olive_condition",
    "olive_quality",
    "olive_type",
    "packaging_condition",
    "packaging_type",
    "pickup_condition",
    "product_condition",
    "storage_condition",
  ]);
  for (const [field, { otherField, values }] of Object.entries(CATEGORIES)) {
    const list = values.map((value) => value.code);
    assert.equal(new Set(list).size, list.length, field);
    assert.ok(
      list.every((code) => /^[a-z0-9_]+$/.test(code)),
      field,
    );
    assert.ok(
      values.every((value) => value.en.trim() && value.ar.trim()),
      field,
    );
    assert.equal(otherField !== null, list.includes("other"), field);
  }
});
