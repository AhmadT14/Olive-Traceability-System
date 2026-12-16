import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { drizzle } from "drizzle-orm/node-postgres";
import { stubModule, stubReader } from "../support/stubModule.js";

stubModule("db/db.js", [], { db: drizzle.mock() });
const reader = stubReader();
const deliveries =
  await import("../../src/db/repositories/delivery.repository.js");
const { getDelayStatistics, listDelays } =
  await import("../../src/services/stats.service.js");
const { delayStatsResponseSchema, delaysResponseSchema } =
  await import("../../src/validation/response.schemas.js");

const offline = drizzle.mock();
const ADMIN = "0xAAAA000000000000000000000000000000000001";
const TRANSPORTER = "0xbbbb000000000000000000000000000000000002";

test("only numeric delays count, and only delivery records are read", () => {
  const { sql, params } = deliveries.summarizeDelays(offline).toSQL();
  assert.ok(
    sql.includes(
      `->>'delay_minutes' ~ '^[0-9]+(\\.[0-9]+)?$' then ("batch_events"."details"->>'delay_minutes')::double precision end)`,
    ),
    sql,
  );
  assert.ok(sql.includes(`count(*) filter (where`), sql);
  assert.ok(sql.includes(`"batch_events"."details_type" in ($1, $2)`), sql);
  assert.deepEqual(params, [
    "transporter_olive_delivery",
    "transporter_oil_delivery",
  ]);
});

test("delayed deliveries are filtered by reason, minimum minutes and transporter", () => {
  const { sql, params } = deliveries
    .listDelayedDeliveries(
      {
        reason: "road_100%",
        minMinutes: 30,
        transporter: TRANSPORTER,
        limit: 5,
        offset: 10,
      },
      offline,
    )
    .toSQL();
  assert.ok(
    sql.includes(
      `left join "transporter_jobs" on (("transporter_jobs"."batch_id" = "batch_events"."batch_id") and ("transporter_jobs"."handover_tx_hash" = "batch_events"."event_tx_hash"))`,
    ),
    sql,
  );
  assert.ok(sql.includes(`ilike $3`), sql);
  assert.ok(sql.includes(`>= $4`), sql);
  assert.ok(sql.includes(`"transporter_jobs"."transporter" = $5`), sql);
  assert.ok(sql.endsWith("limit $6 offset $7"), sql);
  assert.deepEqual(params.slice(2), [
    "%road\\_100\\%%",
    30,
    TRANSPORTER,
    5,
    10,
  ]);
  const plain = deliveries.listDelayedDeliveries({}, offline).toSQL();
  assert.equal(plain.sql.includes("limit"), false, plain.sql);
  for (const key of ["delay_reason_other", "delay_location_other"]) {
    assert.ok(
      plain.sql.includes(
        `nullif(trim("batch_events"."details"->>'${key}'), '')`,
      ),
      plain.sql,
    );
  }
});

test("delays are grouped by reason and by transporter", () => {
  const byReason = deliveries.countDelaysByReason(offline).toSQL().sql;
  assert.ok(byReason.includes(`coalesce(lower(nullif(trim(`), byReason);
  assert.ok(byReason.includes(`'unspecified')`), byReason);
  assert.ok(byReason.includes("group by"), byReason);
  const byTransporter = deliveries
    .countDelaysByTransporter(offline)
    .toSQL().sql;
  assert.ok(
    byTransporter.includes(
      `group by "transporter_jobs"."transporter", "participant_profiles"."name"`,
    ),
    byTransporter,
  );
});

beforeEach(() => {
  reader.hasAdminRole = async (address) => address === ADMIN;
});

test("delay statistics are admin only and keep their shape", async () => {
  await assert.rejects(getDelayStatistics({ address: TRANSPORTER }), {
    status: 403,
  });
  await assert.rejects(listDelays({ address: TRANSPORTER }, {}), {
    status: 403,
  });
});

test("the delay filters are validated", async () => {
  for (const bad of [
    { minMinutes: "-5" },
    { minMinutes: "ten" },
    { transporter: "not-an-address" },
    { reason: "x".repeat(101) },
    { limit: "0" },
  ]) {
    await assert.rejects(listDelays({ address: ADMIN }, bad), {
      status: 400,
    });
  }
});

test("the delay response schemas accept the service shapes", () => {
  assert.ok(
    delayStatsResponseSchema.safeParse({
      deliveries: 12,
      delayed: 3,
      totalMinutes: 150,
      averageMinutes: 50,
      maxMinutes: 90,
      byReason: [{ reason: "checkpoint", count: 2, totalMinutes: 120 }],
      byTransporter: [
        {
          address: TRANSPORTER,
          name: "Fast Trucks",
          count: 3,
          totalMinutes: 150,
        },
        { address: null, name: null, count: 1, totalMinutes: 10 },
      ],
    }).success,
  );
  assert.ok(
    delaysResponseSchema.safeParse({
      total: 1,
      delays: [
        {
          batchId: "B1",
          txHash: `0x${"a".repeat(64)}`,
          transporter: TRANSPORTER,
          delayMinutes: 45,
          delayReason: "checkpoint",
          delayLocation: null,
          delayReasonOther: null,
          delayLocationOther: null,
          delayPlace: "Sinjil road",
          delayLatitude: 32.0325,
          delayLongitude: null,
          recordedAt: "2026-11-26T10:00:00.000Z",
        },
      ],
    }).success,
  );
});
