import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { stubModule, stubReader } from "../support/stubModule.js";

stubModule("db/db.js", [], { db: {} });
const reader = stubReader();
const deliveries = stubModule("db/repositories/delivery.repository.js", [
  "summarizeDelays",
  "countDelaysByReason",
  "countDelaysByTransporter",
  "listDelayedDeliveries",
  "countDelayedDeliveries",
]);
const { getDelayStatistics, listDelays } =
  await import("../../src/services/stats.service.js");

const ADMIN = "0xAAAA000000000000000000000000000000000001";
const TRANSPORTER = "0xbbbb000000000000000000000000000000000002";
const admin = { address: ADMIN };

let asked;
beforeEach(() => {
  asked = [];
  reader.hasAdminRole = async (address) => address === ADMIN;
  deliveries.summarizeDelays = async () => [
    {
      deliveries: 12,
      delayed: 3,
      totalMinutes: 155,
      averageMinutes: 51.666666,
      maxMinutes: 90,
    },
  ];
  deliveries.countDelaysByReason = async () => [
    { reason: "checkpoint", count: 2, totalMinutes: 135 },
    { reason: "unspecified", count: 1, totalMinutes: 20 },
  ];
  deliveries.countDelaysByTransporter = async () => [
    { address: TRANSPORTER, name: "Fast Trucks", count: 3, totalMinutes: 155 },
    { address: null, name: null, count: 1, totalMinutes: 5 },
  ];
  deliveries.listDelayedDeliveries = async (filters) => {
    asked.push(filters);
    return [
      {
        batchId: "B1",
        txHash: `0x${"a".repeat(64)}`,
        recordedAt: new Date("2026-11-26T10:00:00Z"),
        delayMinutes: 45,
        delayReason: "checkpoint",
        delayLocation: undefined,
        delayReasonOther: "Flat tyre",
        delayLocationOther: undefined,
        delayPlace: "Sinjil road",
        delayLatitude: 32.0325,
        delayLongitude: 35.265,
        transporter: TRANSPORTER,
      },
    ];
  };
});

test("delay statistics combine the summary and both breakdowns", async () => {
  const stats = await getDelayStatistics(admin);
  assert.deepEqual(stats, {
    deliveries: 12,
    delayed: 3,
    totalMinutes: 155,
    averageMinutes: 51.7,
    maxMinutes: 90,
    byReason: [
      { reason: "checkpoint", count: 2, totalMinutes: 135 },
      { reason: "unspecified", count: 1, totalMinutes: 20 },
    ],
    byTransporter: [
      {
        address: TRANSPORTER,
        name: "Fast Trucks",
        count: 3,
        totalMinutes: 155,
      },
      { address: null, name: null, count: 1, totalMinutes: 5 },
    ],
  });
});

test("the delay list passes the filters and paging to the database", async () => {
  deliveries.countDelayedDeliveries = async (filters) => {
    counted = filters;
    return 6;
  };
  let counted;
  const { delays, total } = await listDelays(admin, {
    reason: "  checkpoint ",
    minMinutes: "30",
    transporter: TRANSPORTER.toUpperCase().replace("0X", "0x"),
    limit: "5",
  });
  assert.deepEqual(asked, [
    {
      reason: "checkpoint",
      minMinutes: 30,
      transporter: TRANSPORTER,
      limit: 5,
      offset: 0,
    },
  ]);
  assert.equal(total, 6);
  assert.deepEqual(counted, {
    reason: "checkpoint",
    minMinutes: 30,
    transporter: TRANSPORTER,
  });
  assert.equal(delays[0].delayLocation, null);
  assert.equal(delays[0].delayPlace, "Sinjil road");
  assert.equal(delays[0].delayReasonOther, "Flat tyre");
  assert.equal(delays[0].delayLocationOther, null);
  assert.equal(delays[0].delayLatitude, 32.0325);
  assert.equal(delays[0].delayLongitude, 35.265);
  assert.equal(delays[0].delayMinutes, 45);
});

test("an empty reason filter is ignored and a database failure is a 500", async () => {
  deliveries.countDelayedDeliveries = async () => 0;
  await listDelays(admin, { reason: "   " });
  assert.equal(asked[0].reason, undefined);
  deliveries.summarizeDelays = async () => {
    throw new Error("db down");
  };
  await assert.rejects(getDelayStatistics(admin), {
    status: 500,
    message: "delay statistics lookup failed",
  });
});
