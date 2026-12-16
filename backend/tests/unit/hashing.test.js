import { test } from "vitest";
import assert from "node:assert/strict";
import { keccak256, toUtf8Bytes } from "ethers";
import { HASH_FIELDS } from "../../src/hashing/fields.js";
import {
  canonicalValues,
  computeRecordHash,
  normalizeValue,
} from "../../src/hashing/canonical.js";

const farmRow = {
  harvest_date: "2024-03-10",
  location: "Nablus",
  olive_type: "Nabali",
  quantity: "1200.50",
  cultivation_method: "organic",
  irrigation_method: "rain-fed",
  fertilizer_details: "compost",
  pesticide_details: "none",
  harvesting_method: "by hand",
  quality_details: "grade A",
  farm_notes: "early harvest",
};

test("normalizeValue treats empty values as an empty string and trims text", () => {
  assert.equal(normalizeValue("notes", undefined), "");
  assert.equal(normalizeValue("notes", null), "");
  assert.equal(normalizeValue("notes", "  by hand  "), "by hand");
  assert.equal(normalizeValue("notes", "   "), "");
});

test("normalizeValue formats dates as ISO calendar dates", () => {
  assert.equal(
    normalizeValue("harvest_date", new Date("2024-03-10T18:45:00.000Z")),
    "2024-03-10",
  );
  assert.equal(normalizeValue("harvest_date", " 2024-03-10 "), "2024-03-10");
});

test("decimal fields hash the same whatever form the client sends", () => {
  for (const value of [12.5, "12.5", "12.50", " 12.500 "]) {
    assert.equal(normalizeValue("quantity", value), "12.50");
  }
  assert.equal(normalizeValue("quantity_released", 3), "3.00");
  assert.equal(normalizeValue("quantity", ""), "");
  assert.equal(normalizeValue("quantity", "abc"), "abc");
  // expected_duration is an integer, not a decimal field.
  assert.equal(normalizeValue("expected_duration", 30), "30");
});

test("a quantity sent as number, string, or padded string yields one hash", () => {
  const hashes = [12.5, "12.5", "12.50"].map((quantity) =>
    computeRecordHash("farm", { ...farmRow, quantity }),
  );
  assert.equal(new Set(hashes).size, 1);
});

test("computeRecordHash hashes the declared fields in order", () => {
  const expected = keccak256(
    toUtf8Bytes(
      JSON.stringify(
        HASH_FIELDS.farm.map((f) =>
          f === "quantity" ? "1200.50" : farmRow[f],
        ),
      ),
    ),
  );
  assert.equal(computeRecordHash("farm", farmRow), expected);
});

test("computeRecordHash ignores fields outside the stage field list", () => {
  assert.equal(
    computeRecordHash("farm", { ...farmRow, extra: "ignored", batchId: "B1" }),
    computeRecordHash("farm", farmRow),
  );
});

test("computeRecordHash changes when a hashed field changes", () => {
  assert.notEqual(
    computeRecordHash("farm", farmRow),
    computeRecordHash("farm", { ...farmRow, location: "Jenin" }),
  );
  assert.notEqual(
    computeRecordHash("farm", farmRow),
    computeRecordHash("farm", { ...farmRow, quantity: "1200.51" }),
  );
});

test("computeRecordHash rejects unknown stages", () => {
  assert.throws(() => computeRecordHash("unknown", {}), /no field list/);
});

test("every stage in HASH_FIELDS can be hashed from an empty record", () => {
  for (const stage of Object.keys(HASH_FIELDS)) {
    assert.equal(canonicalValues(stage, {}).length, HASH_FIELDS[stage].length);
    assert.match(computeRecordHash(stage, {}), /^0x[0-9a-f]{64}$/);
  }
});

const delivery = {
  quantity_delivered: "10",
  olive_condition: "good",
  unloading_details: "dock 2",
  transport_conditions: "dry",
  notes: "on time",
};

test("a delivery without delay fields hashes as it did before they existed", () => {
  const expected = keccak256(
    toUtf8Bytes(JSON.stringify(["10.00", "good", "dock 2", "dry", "on time"])),
  );
  assert.equal(
    computeRecordHash("transporter_olive_outgoing", delivery),
    expected,
  );
  assert.equal(
    computeRecordHash("transporter_olive_outgoing", {
      ...delivery,
      delay_reason: "  ",
      delay_location: "",
    }),
    expected,
  );
});

test("the delay place is a third group, so older delays keep their hash", () => {
  const delayed = {
    ...delivery,
    delay_minutes: 30,
    delay_reason: "weather",
    delay_place: " Sinjil road ",
  };
  assert.deepEqual(
    canonicalValues("transporter_olive_outgoing", delayed).slice(5),
    ["30", "weather", "", "Sinjil road", "", ""],
  );
  assert.deepEqual(
    canonicalValues("transporter_oil_outgoing", {
      ...delayed,
      delay_reason: "other",
      delay_reason_other: "flat tyre",
      delay_latitude: 32.0325,
      delay_longitude: 35.265,
    }).slice(HASH_FIELDS.transporter_oil_outgoing.length),
    ["30", "other", "", "flat tyre", "", "Sinjil road", "32.0325", "35.265"],
  );
});

test("the delay other texts are a second group after the delay fields", () => {
  const delayed = {
    ...delivery,
    delay_minutes: 30,
    delay_reason: "other",
    delay_location: "huwwara",
  };
  assert.deepEqual(
    canonicalValues("transporter_olive_outgoing", delayed).slice(5),
    ["30", "other", "huwwara"],
  );
  assert.deepEqual(
    canonicalValues("transporter_olive_outgoing", {
      ...delayed,
      delay_reason_other: "flat tyre",
    }).slice(5),
    ["30", "other", "huwwara", "flat tyre", ""],
  );
  assert.deepEqual(
    canonicalValues("transporter_oil_outgoing", {
      delay_location_other: "Beit Iba",
    }).slice(HASH_FIELDS.transporter_oil_outgoing.length),
    ["", "Beit Iba"],
  );
});

test("farm coordinates and other texts are hashed only when set", () => {
  const plain = canonicalValues("farm", farmRow);
  assert.equal(plain.length, HASH_FIELDS.farm.length);
  assert.equal(
    computeRecordHash("farm", { ...farmRow, olive_type_other: " " }),
    computeRecordHash("farm", farmRow),
  );

  const placed = canonicalValues("farm", {
    ...farmRow,
    latitude: 32.221,
    longitude: 35.254,
  });
  assert.deepEqual(placed.slice(HASH_FIELDS.farm.length), [
    "32.221",
    "35.254",
    "",
    "",
    "",
    "",
  ]);
  assert.notEqual(
    computeRecordHash("farm", {
      ...farmRow,
      latitude: 32.221,
      longitude: 35.254,
    }),
    computeRecordHash("farm", {
      ...farmRow,
      latitude: 32.222,
      longitude: 35.254,
    }),
  );
  assert.notEqual(
    computeRecordHash("farm", {
      ...farmRow,
      harvesting_method_other: "ladders",
    }),
    computeRecordHash("farm", farmRow),
  );
});

test("the mill listing hashes the packaging type and other texts only when set", () => {
  const listing = {
    pressing_date: "2026-11-02",
    extraction_method: "other",
    output_quantity: "200",
    oil_quality: "extra_virgin",
    packaging_details: "drums",
    qr_code_reference: "QR-1",
  };
  assert.equal(
    canonicalValues("mill_oil", listing).length,
    HASH_FIELDS.mill_oil.length,
  );
  assert.deepEqual(
    canonicalValues("mill_oil", {
      ...listing,
      packaging_type: "tin_16l",
      extraction_method_other: "decanter",
    }).slice(HASH_FIELDS.mill_oil.length),
    ["tin_16l", "", "decanter"],
  );
});

test("delay fields are hashed after the delivery fields when any is set", () => {
  assert.deepEqual(
    canonicalValues("transporter_oil_outgoing", {
      quantity_delivered: 5,
      delay_reason: "checkpoint",
    }),
    ["5.00", "", "", "", "", "", "", "checkpoint", ""],
  );
  assert.deepEqual(
    canonicalValues("transporter_olive_outgoing", {
      ...delivery,
      delay_minutes: 0,
    }).slice(5),
    ["0", "", ""],
  );
  assert.notEqual(
    computeRecordHash("transporter_olive_outgoing", {
      ...delivery,
      delay_minutes: 30,
    }),
    computeRecordHash("transporter_olive_outgoing", delivery),
  );
});
