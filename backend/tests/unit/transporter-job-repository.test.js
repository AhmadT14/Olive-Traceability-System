import { test } from "vitest";
import assert from "node:assert/strict";
import { drizzle } from "drizzle-orm/node-postgres";
import { stubModule } from "../support/stubModule.js";

stubModule("db/db.js", [], { db: drizzle.mock() });
const repository =
  await import("../../src/db/repositories/transporterJob.repository.js");

const offline = drizzle.mock();
const CALLER = "0xaaaa000000000000000000000000000000000001";

function fakeExec(rows) {
  const seen = {};
  const chain = {
    select: (columns) => {
      seen.columns = Object.keys(columns);
      return chain;
    },
    from: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: async (n) => {
      seen.limit = n;
      return rows;
    },
  };
  return { exec: chain, seen };
}

test("findClaimableForTransporter returns the best open job or null", async () => {
  const job = { id: 7, status: "reserved", transporter: CALLER };
  const found = fakeExec([job]);
  assert.deepEqual(
    await repository.findClaimableForTransporter("B1", CALLER, found.exec),
    job,
  );
  assert.deepEqual(found.seen, {
    columns: ["id", "status", "transporter"],
    limit: 1,
  });
  assert.equal(
    await repository.findClaimableForTransporter(
      "B1",
      CALLER,
      fakeExec([]).exec,
    ),
    null,
  );
});

test("findClaimableForTransporter looks only at open jobs and prefers the caller's reservation", async () => {
  const sqlOf = {
    select: (columns) => ({
      from: (table) => ({
        where: (where) => ({
          orderBy: (...order) => ({
            limit: async (n) => [
              offline
                .select(columns)
                .from(table)
                .where(where)
                .orderBy(...order)
                .limit(n)
                .toSQL(),
            ],
          }),
        }),
      }),
    }),
  };
  const { sql, params } = await repository.findClaimableForTransporter(
    "B1",
    CALLER,
    sqlOf,
  );
  assert.ok(sql.includes(`"transporter_jobs"."status" in ($2, $3)`), sql);
  assert.ok(
    sql.includes(
      `order by case when "transporter_jobs"."transporter" = $4 then 0 when "transporter_jobs"."status" = 'available' then 1 else 2 end`,
    ),
    sql,
  );
  assert.deepEqual(params, ["B1", "available", "reserved", CALLER, 1]);
});

test("releaseReservation only matches the caller's reserved job", () => {
  const { sql, params } = repository
    .releaseReservation(7, CALLER, offline)
    .toSQL();
  assert.ok(
    sql.includes(
      `where (("transporter_jobs"."id" = $5) and ("transporter_jobs"."status" = $6) and ("transporter_jobs"."transporter" = $7))`,
    ),
    sql,
  );
  assert.ok(sql.includes(`"reserve_tx_hash" = $3`), sql);
  assert.deepEqual(params, [
    null,
    "available",
    null,
    null,
    7,
    "reserved",
    CALLER,
  ]);
});

test("the job lists select reservedAt and mine=true includes reserved jobs", () => {
  const { sql, params } = repository
    .listActiveForTransporter(CALLER, offline)
    .toSQL();
  assert.match(sql, /"reserved_at"/);
  assert.deepEqual(params, [CALLER, "reserved", "claimed", "handover_pending"]);
  assert.match(repository.listAvailable(offline).toSQL().sql, /"reserved_at"/);
});

test("findReservedByBatchId returns the batch's reserved job or null", async () => {
  const found = fakeExec([{ id: 4, status: "reserved", batchId: "B1" }]);
  const chain = found.exec;
  chain.where = () => chain;
  chain.orderBy = () => chain;
  assert.deepEqual(await repository.findReservedByBatchId("B1", chain), {
    id: 4,
    status: "reserved",
    batchId: "B1",
  });
  assert.equal(found.seen.limit, 1);
  assert.equal(
    await repository.findReservedByBatchId("B1", fakeExec([]).exec),
    null,
  );
});

test("listReserved selects every reserved job with its batch and transporter", () => {
  const { sql, params } = repository.listReserved(offline).toSQL();
  assert.ok(
    sql.startsWith(
      `select "id", "batch_id", "transporter" from "transporter_jobs"`,
    ),
    sql,
  );
  assert.deepEqual(params, ["reserved"]);
});

test("received batches can be searched by batch id, farm name or olive variety", async () => {
  const { sql, params } = repository
    .listReceivedByParty(CALLER, { query: "nab", limit: 5 }, offline)
    .toSQL();
  assert.ok(sql.includes(`left join "batch_events" "farm_event"`), sql);
  assert.ok(sql.includes(`left join "transporter_jobs" "farm_job"`), sql);
  assert.ok(sql.includes(`"transporter_jobs"."batch_id" ilike`), sql);
  assert.ok(sql.includes(`"participant_profiles"."name" ilike`), sql);
  assert.ok(sql.includes(`"farm_event"."details"->>'olive_type' ilike`), sql);
  assert.equal(params.filter((value) => value === "%nab%").length, 3);
  const plain = repository.listReceivedByParty(CALLER, {}, offline).toSQL();
  assert.equal(plain.sql.includes("ilike"), false, plain.sql);
});

test("received batches carry their receipt type and can be filtered by it", async () => {
  const filtered = repository
    .listReceivedByParty(CALLER, { detailsType: "storage_intake" }, offline)
    .toSQL();
  assert.ok(
    filtered.sql.includes(`"batch_events"."details_type" = $`),
    filtered.sql,
  );
  assert.ok(filtered.params.includes("storage_intake"));
  const plain = repository.listReceivedByParty(CALLER, {}, offline).toSQL();
  assert.ok(plain.sql.includes(`"batch_events"."details_type"`), plain.sql);
  assert.equal(
    plain.sql.includes(`"batch_events"."details_type" = $`),
    false,
    plain.sql,
  );
});

test("the received count uses the same filters as the list", async () => {
  const seen = {};
  const counting = {
    select: (columns) => {
      seen.columns = Object.keys(columns);
      const chain = {
        from: () => chain,
        innerJoin: () => chain,
        leftJoin: () => chain,
        where: async () => [{ total: 4 }],
      };
      return chain;
    },
  };
  assert.equal(
    await repository.countReceivedByParty(CALLER, { query: "x" }, counting),
    4,
  );
  assert.deepEqual(seen.columns, ["total"]);
});
