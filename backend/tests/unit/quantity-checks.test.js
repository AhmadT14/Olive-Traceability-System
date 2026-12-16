import { test } from "vitest";
import assert from "node:assert/strict";
import {
  checkNewQuantity,
  checkQuantities,
} from "../../src/hashing/quantities.js";
import { verificationResponseSchema } from "../../src/validation/response.schemas.js";

const tx = (n) => `0x${String(n).padStart(64, "0")}`;

const record = (n, detailsType, details) => ({
  txHash: tx(n),
  detailsType,
  details,
});

const historyOf = (events) =>
  [...events]
    .sort((a, b) => a.txHash.localeCompare(b.txHash))
    .map((event) => ({ name: "Event", txHash: event.txHash.toUpperCase() }));

const farmToMill = (over = {}) => [
  record(1, "farm", { quantity: over.listed ?? 500 }),
  record(2, "transporter_olive_pickup", {
    quantity_picked_up: over.pickedUp ?? 500,
  }),
  record(3, "transporter_olive_delivery", {
    quantity_delivered: over.delivered ?? 500,
  }),
  record(4, "mill_intake", { quantity_received: over.received ?? 500 }),
];

const run = (events) => checkQuantities(events, historyOf(events));

test("a journey whose quantities agree gives no warning", () => {
  assert.deepEqual(run(farmToMill()), []);
  assert.deepEqual(
    run(farmToMill({ pickedUp: 495, delivered: 495, received: 495 })),
    [],
  );
  assert.deepEqual(run(farmToMill({ delivered: 495, received: "490.50" })), []);
});

test("picking up more than was listed is a warning", () => {
  assert.deepEqual(run(farmToMill({ pickedUp: "500.01" }))[0], {
    type: "quantity_mismatch",
    leg: "Farm → Mill",
    check: "picked_up_vs_listed",
    earlier: {
      detailsType: "farm",
      field: "quantity",
      value: "500.00",
      txHash: tx(1),
    },
    later: {
      detailsType: "transporter_olive_pickup",
      field: "quantity_picked_up",
      value: "500.01",
      txHash: tx(2),
    },
  });
});

test("picking up more than 1% below the listed quantity is a warning", () => {
  for (const pickedUp of [494.99, 480]) {
    const warnings = run(
      farmToMill({ pickedUp, delivered: pickedUp, received: pickedUp }),
    );
    assert.deepEqual(
      warnings.map((w) => [w.check, w.earlier.value, w.later.value]),
      [["picked_up_vs_listed", "500.00", pickedUp.toFixed(2)]],
    );
  }
});

test("delivered and received may differ by up to 1% of the earlier quantity", () => {
  assert.deepEqual(run(farmToMill({ delivered: 495, received: 490.05 })), []);

  const warnings = run(farmToMill({ delivered: 494.99, received: 460 }));
  assert.deepEqual(
    warnings.map((w) => [w.check, w.earlier.value, w.later.value]),
    [
      ["delivered_vs_picked_up", "500.00", "494.99"],
      ["received_vs_delivered", "494.99", "460.00"],
    ],
  );

  assert.deepEqual(
    run(farmToMill({ delivered: 506 })).map((w) => w.check),
    ["delivered_vs_picked_up", "received_vs_delivered"],
  );
});

test("a missing or non-numeric quantity skips its checks", () => {
  const events = farmToMill();
  events[1].details = { quantity_picked_up: "" };
  events[2].details = { quantity_delivered: "about 400" };
  assert.deepEqual(run(events), []);
  events[3].details = {};
  assert.deepEqual(run(events), []);
});

test("each oil leg is checked on its own and pressing is never compared", () => {
  const events = [
    ...farmToMill(),
    record(5, "mill_outgoing", { output_quantity: 80 }),
    record(6, "transporter_oil_pickup", { quantity_picked_up: 80 }),
    record(7, "transporter_oil_delivery", { quantity_delivered: 80 }),
    record(8, "storage_intake", { quantity_received: 80 }),
    record(9, "storage_outgoing", { quantity_released: 60 }),
    record(10, "transporter_oil_pickup", { quantity_picked_up: 70 }),
    record(11, "transporter_oil_delivery", { quantity_delivered: 70 }),
    record(12, "exporter_intake", { quantity_received: 50 }),
  ];
  const warnings = run(events);
  assert.deepEqual(
    warnings.map((w) => [w.leg, w.check, w.earlier.txHash, w.later.txHash]),
    [
      ["Storage → Exporter", "picked_up_vs_listed", tx(9), tx(10)],
      ["Storage → Exporter", "received_vs_delivered", tx(11), tx(12)],
    ],
  );
});

test("records are paired in chain order, not in the order they were saved", () => {
  const events = farmToMill({ delivered: 400 }).reverse();
  assert.deepEqual(
    run(events).map((w) => w.check),
    ["delivered_vs_picked_up", "received_vs_delivered"],
  );
});

test("records whose transaction is not in the chain history are left out", () => {
  const events = farmToMill({ pickedUp: 900 });
  const history = historyOf(events).filter(
    (entry) => entry.txHash !== tx(2).toUpperCase(),
  );
  assert.deepEqual(checkQuantities(events, history), []);
});

test("the verify response schema accepts the warnings", () => {
  const response = {
    batch: {
      batchId: "B1",
      status: "Claimed",
      stage: "Mill",
      custodian: "0x1",
      pendingTarget: "0x0",
      destination: "0x0",
      reservedBy: "0x0",
      reservedUntil: null,
    },
    integrityStatus: "verified",
    events: [],
    missingRecords: [],
    warnings: run(farmToMill({ received: 100 })),
  };
  assert.equal(response.warnings.length, 1);
  assert.ok(verificationResponseSchema.safeParse(response).success);
});

test("a record being prepared is compared with the saved records of its leg", () => {
  const saved = farmToMill().slice(0, 3);
  const history = historyOf(saved);

  assert.deepEqual(
    checkNewQuantity(saved, history, "mill_intake", {
      quantity_received: 500,
    }),
    [],
  );

  const [warning] = checkNewQuantity(saved, history, "mill_intake", {
    quantity_received: 450,
  });
  assert.equal(warning.check, "received_vs_delivered");
  assert.equal(warning.earlier.txHash, tx(3));
  assert.deepEqual(warning.later, {
    detailsType: "mill_intake",
    field: "quantity_received",
    value: "450.00",
    txHash: "",
  });
});

test("a record being prepared does not repeat warnings of saved records", () => {
  const saved = farmToMill({ pickedUp: 600 }).slice(0, 2);
  assert.equal(run(saved).length, 1);
  assert.deepEqual(
    checkNewQuantity(saved, historyOf(saved), "transporter_olive_delivery", {
      quantity_delivered: 600,
    }),
    [],
  );
  assert.equal(
    checkNewQuantity(saved, historyOf(saved), "transporter_olive_pickup", {
      quantity_picked_up: 700,
    }).length,
    0,
  );
});

test("a pickup being prepared is compared with the listed quantity", () => {
  const saved = farmToMill().slice(0, 1);
  const prepare = (quantity) =>
    checkNewQuantity(saved, historyOf(saved), "transporter_olive_pickup", {
      quantity_picked_up: quantity,
    }).map((warning) => warning.check);

  assert.deepEqual(prepare(520), ["picked_up_vs_listed"]);
  assert.deepEqual(prepare(300), ["picked_up_vs_listed"]);
  assert.deepEqual(prepare(495), []);
});
