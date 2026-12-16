import { test } from "vitest";
import assert from "node:assert/strict";
import { getNextStage } from "../../src/chain/checks.js";
import {
  createBatchSchema,
  farmPreparationSchema,
} from "../../src/validation/batch.schemas.js";
import {
  exporterListingSchema,
  importerListingSchema,
  millListingSchema,
  storageListingSchema,
} from "../../src/validation/listing.schemas.js";
import { receiptSchemas } from "../../src/validation/receipt.schemas.js";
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
import {
  oilDeliverySchema,
  oliveDeliverySchema,
  prepareOilDeliverySchema,
  prepareOilPickupSchema,
  prepareOliveDeliverySchema,
  prepareOlivePickupSchema,
} from "../../src/validation/transporter.schemas.js";

const wallet = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const TX = `0x${"a".repeat(64)}`;
const route = { batchId: "NAB-2026-7K3Q", destinationAddress: wallet };

const forms = [
  ["farm prepare", farmPreparationSchema, { ...route, ...FARM_RECORD }],
  [
    "farm save",
    createBatchSchema,
    { batchId: "NAB-2026-7K3Q", txHash: TX, ...FARM_RECORD },
  ],
  ["mill listing", millListingSchema, { ...route, ...MILL_LISTING }],
  ["storage listing", storageListingSchema, { ...route, ...STORAGE_LISTING }],
  [
    "exporter listing",
    exporterListingSchema,
    { ...route, ...SHIPMENT_LISTING },
  ],
  [
    "importer listing",
    importerListingSchema,
    { ...route, ...SHIPMENT_LISTING },
  ],
  ...Object.entries(receiptSchemas).map(([stage, { schema }]) => [
    `${stage} receipt`,
    schema,
    RECEIPTS[stage],
  ]),
  [
    "olive pickup",
    prepareOlivePickupSchema,
    { batchId: "NAB-2026-7K3Q", ...OLIVE_PICKUP },
  ],
  [
    "oil pickup",
    prepareOilPickupSchema,
    { batchId: "NAB-2026-7K3Q", ...OIL_PICKUP },
  ],
  [
    "olive delivery",
    prepareOliveDeliverySchema,
    { batchId: "NAB-2026-7K3Q", targetAddress: wallet, ...OLIVE_DELIVERY },
  ],
  [
    "oil delivery",
    prepareOilDeliverySchema,
    { batchId: "NAB-2026-7K3Q", targetAddress: wallet, ...OIL_DELIVERY },
  ],
];

const OPTIONAL = new Set([
  "batchId",
  "destinationAddress",
  "targetAddress",
  "txHash",
]);

test("a complete record passes every form, without a txHash at prepare", () => {
  for (const [name, schema, record] of forms) {
    assert.ok(schema.safeParse(record).success, name);
  }
});

test("every record field is required and must not be blank", () => {
  for (const [name, schema, record] of forms) {
    for (const field of Object.keys(record)) {
      if (OPTIONAL.has(field)) continue;
      const blank = typeof record[field] === "number" ? 0 : "   ";
      for (const value of [undefined, "", blank]) {
        assert.equal(
          schema.safeParse({ ...record, [field]: value }).success,
          false,
          `${name} accepted ${field}=${JSON.stringify(value)}`,
        );
      }
    }
  }
});

test("notes and attachments stay optional", () => {
  const farm = { ...route, ...FARM_RECORD };
  assert.ok(farmPreparationSchema.safeParse(farm).success);
  assert.ok(
    farmPreparationSchema.safeParse({
      ...farm,
      farm_notes: "",
      attachments: [],
    }).success,
  );
  assert.ok(
    millListingSchema.safeParse({ ...route, ...MILL_LISTING, notes: "" })
      .success,
  );
});

test("quantities must be numbers greater than 0", () => {
  const farm = { ...route, ...FARM_RECORD };
  for (const quantity of [12.5, "12.5", " 7 "]) {
    assert.ok(farmPreparationSchema.safeParse({ ...farm, quantity }).success);
  }
  for (const quantity of [0, -1, "0", "-3", "abc", "", "  ", NaN, Infinity]) {
    assert.equal(
      farmPreparationSchema.safeParse({ ...farm, quantity }).success,
      false,
      `accepted quantity ${String(quantity)}`,
    );
  }
});

test("a delay needs its reason, and the checkpoint or the place it happened", () => {
  const prepare = { batchId: "NAB-2026-7K3Q", targetAddress: wallet };
  const save = { txHash: TX };
  for (const [schema, base] of [
    [prepareOilDeliverySchema, { ...prepare, ...OIL_DELIVERY }],
    [oilDeliverySchema, { ...save, ...OIL_DELIVERY }],
    [prepareOliveDeliverySchema, { ...prepare, ...OLIVE_DELIVERY }],
    [oliveDeliverySchema, { ...save, ...OLIVE_DELIVERY }],
  ]) {
    assert.ok(schema.safeParse({ ...base, delay_minutes: 0 }).success);
    assert.ok(
      schema.safeParse({
        ...base,
        delay_minutes: 30,
        delay_reason: "checkpoint",
        delay_location: "huwwara",
      }).success,
    );
    const missing = schema.safeParse({ ...base, delay_minutes: 30 });
    assert.equal(missing.success, false);
    assert.deepEqual(
      missing.error.issues.map((issue) => issue.path[0]).sort(),
      ["delay_reason"],
    );
    assert.equal(
      schema.safeParse({
        ...base,
        delay_minutes: 30,
        delay_reason: "checkpoint",
        delay_location: " ",
      }).success,
      false,
    );

    const issuesOf = (delay) =>
      (schema.safeParse({ ...base, ...delay }).error?.issues ?? []).map(
        (issue) => issue.path[0],
      );
    assert.deepEqual(
      issuesOf({ delay_minutes: 30, delay_reason: "checkpoint" }),
      ["delay_location"],
    );
    for (const reason of [
      "road_closure",
      "truck_breakdown",
      "weather",
      "traffic",
    ]) {
      const delay = { delay_minutes: 30, delay_reason: reason };
      const placed = { ...delay, delay_place: "Sinjil road" };
      const point = { delay_latitude: 32.0325, delay_longitude: 35.265 };
      assert.deepEqual(issuesOf(placed), []);
      assert.deepEqual(issuesOf({ ...placed, ...point }), []);
      assert.deepEqual(issuesOf(delay), ["delay_place"]);
      assert.deepEqual(issuesOf({ ...delay, ...point }), ["delay_place"]);
      assert.deepEqual(issuesOf({ ...placed, delay_location: "huwwara" }), [
        "delay_location",
      ]);
      assert.deepEqual(issuesOf({ ...placed, delay_latitude: 32.0325 }), [
        "delay_longitude",
      ]);
      for (const bad of ["", "  ", "x".repeat(256), 5]) {
        assert.ok(issuesOf({ ...delay, delay_place: bad }).length > 0);
      }
      assert.ok(
        issuesOf({ ...placed, delay_latitude: 91, delay_longitude: 35 })
          .length > 0,
      );
    }
    assert.deepEqual(issuesOf({ delay_location: "huwwara" }), [
      "delay_location",
      "delay_minutes",
    ]);
    assert.deepEqual(issuesOf({ delay_place: "Sinjil road" }), [
      "delay_place",
      "delay_minutes",
    ]);
    for (const minutes of [undefined, 0]) {
      assert.deepEqual(
        issuesOf({
          delay_minutes: minutes,
          delay_reason: "traffic",
          delay_place: "Sinjil road",
        }),
        ["delay_minutes"],
      );
      assert.deepEqual(
        issuesOf({
          delay_minutes: minutes,
          delay_reason: "checkpoint",
          delay_location: "huwwara",
        }),
        ["delay_minutes"],
      );
    }
    assert.deepEqual(issuesOf({ delay_minutes: 0 }), []);
    assert.deepEqual(issuesOf({}), []);
    assert.deepEqual(
      issuesOf({
        delay_minutes: 30,
        delay_reason: "checkpoint",
        delay_location: "huwwara",
        delay_place: "Sinjil road",
      }),
      ["delay_place"],
    );
  }
});

test("getNextStage gives the stage a receipt moves the batch to", () => {
  assert.equal(getNextStage("Farm"), "Mill");
  assert.equal(getNextStage("Mill"), "Storage");
  assert.equal(getNextStage("Storage"), "Exporter");
  assert.equal(getNextStage("Exporter"), "Importer");
  assert.equal(getNextStage("Importer"), "Retailer");
  assert.equal(getNextStage("Retailer"), null);
  assert.equal(getNextStage("nonsense"), null);
});

test("every receiving stage has a receipt definition for its own role", () => {
  const roles = {
    Mill: "MILL",
    Storage: "STORAGE",
    Exporter: "EXPORTER",
    Importer: "IMPORTER",
    Retailer: "RETAILER",
  };
  assert.deepEqual(Object.keys(receiptSchemas), Object.keys(roles));
  for (const [stage, role] of Object.entries(roles)) {
    assert.equal(receiptSchemas[stage].role, role);
  }
  // A batch about to be received is still in the sender's stage, so every
  // stage that has a next stage must resolve to a receipt definition.
  for (const sender of ["Farm", "Mill", "Storage", "Exporter", "Importer"]) {
    assert.ok(
      receiptSchemas[getNextStage(sender)],
      `no receipt after ${sender}`,
    );
  }
});
