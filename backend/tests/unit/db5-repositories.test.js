import { test } from "vitest";
import assert from "node:assert/strict";
import { drizzle } from "drizzle-orm/node-postgres";
import { stubModule } from "../support/stubModule.js";

stubModule("db/db.js", [], { db: drizzle.mock() });
const applications =
  await import("../../src/db/repositories/registrationApplication.repository.js");
const pendingSaves =
  await import("../../src/db/repositories/pendingSave.repository.js");

const offline = drizzle.mock();
const WALLET = "0xaaaa000000000000000000000000000000000001";
const ADMIN = "0xbbbb000000000000000000000000000000000002";
const HASH = `0x${"c".repeat(64)}`;
const TX = `0x${"d".repeat(64)}`;

test("a new application is always stored as pending", () => {
  const { sql, params } = applications
    .insert(
      { walletAddress: WALLET, role: "FARMER", profile: { name: "Farm" } },
      offline,
    )
    .toSQL();
  assert.ok(sql.startsWith(`insert into "registration_applications"`), sql);
  assert.ok(params.includes("pending"));
  assert.ok(sql.endsWith("returning *") || sql.includes("returning"), sql);
});

test("an application is resolved only while it is pending", () => {
  const { sql, params } = applications
    .resolve(
      3,
      { status: "rejected", reviewedBy: ADMIN, rejectionReason: "unknown" },
      offline,
    )
    .toSQL();
  assert.ok(sql.includes(`"reviewed_at" = now()`), sql);
  assert.ok(
    sql.includes(
      `where ("registration_applications"."id" = $4 and "registration_applications"."status" = $5)`,
    ) ||
      sql.includes(
        `where (("registration_applications"."id" = $4) and ("registration_applications"."status" = $5))`,
      ),
    sql,
  );
  assert.deepEqual(params, ["rejected", "unknown", ADMIN, 3, "pending"]);
});

test("the application list filters by status and pages", () => {
  const filtered = applications
    .list({ status: "pending", limit: 10, offset: 20 }, offline)
    .toSQL();
  assert.ok(filtered.sql.includes(`"status" = $1`), filtered.sql);
  assert.ok(filtered.sql.includes("limit $2 offset $3"), filtered.sql);
  assert.deepEqual(filtered.params, ["pending", 10, 20]);
  const all = applications.list({}, offline).toSQL();
  assert.equal(all.sql.includes("where"), false, all.sql);
  assert.equal(all.sql.includes("limit"), false, all.sql);
  assert.ok(
    applications
      .findLatestByWallet(WALLET, offline)
      .toSQL()
      .sql.includes(`order by "registration_applications"."created_at" desc`),
  );
});

test("a pending save takes its tx hash once, from its own wallet", () => {
  const { sql, params } = pendingSaves
    .attachTxHash(5, WALLET, TX, offline)
    .toSQL();
  assert.ok(sql.includes(`"tx_hash" is null`), sql);
  assert.deepEqual(params, [TX, 5, WALLET, "pending"]);
});

test("the reconciler finds a pending save by batch and data hash", () => {
  const { sql, params } = pendingSaves
    .findPendingByBatchAndHash("B1", HASH, offline)
    .toSQL();
  assert.ok(sql.includes(`order by "pending_saves"."created_at" asc`), sql);
  assert.deepEqual(params, ["B1", HASH, "pending", 1]);
  assert.deepEqual(pendingSaves.listPending(50, offline).toSQL().params, [
    "pending",
    50,
  ]);
});

test("a pending save is resolved once and can record the tx hash", () => {
  const confirmed = pendingSaves
    .resolve(5, { status: "confirmed", txHash: TX }, offline)
    .toSQL();
  assert.ok(confirmed.sql.includes(`"resolved_at" = now()`), confirmed.sql);
  assert.ok(confirmed.params.includes(TX));
  assert.deepEqual(confirmed.params.slice(-2), [5, "pending"]);
  const failed = pendingSaves
    .resolve(6, { status: "failed", failureReason: "reverted" }, offline)
    .toSQL();
  assert.equal(failed.sql.includes(`"tx_hash"`), false, failed.sql);
  assert.deepEqual(failed.params, ["failed", "reverted", 6, "pending"]);
  const mine = pendingSaves
    .listForWallet(WALLET, { limit: 5 }, offline)
    .toSQL();
  assert.deepEqual(mine.params, [WALLET, 5]);
});

test("pending saves and applications are looked up by their keys", () => {
  const draft = pendingSaves
    .insert(
      {
        walletAddress: WALLET,
        batchId: "B1",
        detailsType: "farm",
        payload: { harvest_date: "2026-10-01" },
        dataHash: HASH,
      },
      offline,
    )
    .toSQL();
  assert.ok(draft.sql.startsWith(`insert into "pending_saves"`), draft.sql);
  assert.ok(draft.params.includes("pending"));
  assert.deepEqual(pendingSaves.findByTxHash(TX, offline).toSQL().params, [
    TX,
    1,
  ]);
  assert.deepEqual(applications.findById(3, offline).toSQL().params, [3, 1]);
});

test("old failed drafts can be deleted, nothing else", () => {
  const cutoff = new Date("2026-10-01T00:00:00Z");
  const { sql, params } = pendingSaves
    .deleteFailedBefore(cutoff, offline)
    .toSQL();
  assert.ok(sql.startsWith(`delete from "pending_saves"`), sql);
  assert.ok(sql.includes(`"pending_saves"."resolved_at" < $2`), sql);
  assert.equal(params[0], "failed");
  assert.equal(params[1], cutoff.toISOString());
});

test("the farm record search matches id, olive type and farm name, with escaped wildcards", async () => {
  const { searchFarmRecords } =
    await import("../../src/db/repositories/batchEvent.repository.js");
  const { sql, params } = searchFarmRecords(
    {
      query: "50%_off",
      harvestFrom: "2026-09-01",
      harvestTo: "2026-10-31",
      limit: 10,
      offset: 20,
    },
    offline,
  ).toSQL();
  assert.ok(sql.includes(`"batch_events"."batch_id" ilike $2`), sql);
  assert.ok(sql.includes(`->>'olive_type' ilike $3`), sql);
  assert.ok(sql.includes(`"participant_profiles"."name" ilike $4`), sql);
  assert.ok(sql.includes(`->>'harvest_date' >= $5`), sql);
  assert.ok(sql.includes(`->>'harvest_date' <= $6`), sql);
  assert.ok(
    sql.includes(
      `left join "transporter_jobs" on (("transporter_jobs"."batch_id" = "batch_events"."batch_id") and ("transporter_jobs"."listing_tx_hash" = "batch_events"."event_tx_hash"))`,
    ),
    sql,
  );
  assert.ok(sql.endsWith("limit $7 offset $8"), sql);
  assert.deepEqual(params, [
    "farm",
    "%50\\%\\_off%",
    "%50\\%\\_off%",
    "%50\\%\\_off%",
    "2026-09-01",
    "2026-10-31",
    10,
    20,
  ]);

  const plain = searchFarmRecords({}, offline).toSQL();
  assert.deepEqual(plain.params, ["farm"]);
  assert.equal(plain.sql.includes("limit"), false);
});

test("a stored file is kept once per hash and read back by hash", async () => {
  const files =
    await import("../../src/db/repositories/attachment.repository.js");
  const hash = "a".repeat(64);
  const insert = files
    .insertIfAbsent(
      {
        sha256: hash,
        contentType: "application/pdf",
        sizeBytes: 3,
        fileName: "report.pdf",
        bytes: Buffer.from("%PD"),
        uploadedBy: WALLET,
      },
      offline,
    )
    .toSQL();
  assert.ok(insert.sql.startsWith(`insert into "attachments"`), insert.sql);
  assert.ok(
    insert.sql.includes(`on conflict ("sha256") do nothing`),
    insert.sql,
  );
  const info = files.findInfo(hash, offline).toSQL();
  assert.equal(info.sql.includes(`"bytes"`), false, info.sql);
  assert.ok(info.sql.includes(`"uploaded_by"`), info.sql);
  assert.deepEqual(info.params, [hash, 1]);
  const full = files.findBySha256(hash, offline).toSQL();
  assert.ok(full.sql.includes(`"bytes"`), full.sql);
});

test("the participant directory searches name, location and address", async () => {
  const participants =
    await import("../../src/db/repositories/participant.repository.js");
  const { sql, params } = participants
    .listDirectory({ query: "nablus" }, offline)
    .toSQL();
  assert.ok(sql.includes(`"participant_profiles"."name" ilike $1`), sql);
  assert.ok(sql.includes(`"participant_profiles"."location" ilike $2`), sql);
  assert.ok(sql.includes(`"participants"."wallet_address" ilike $3`), sql);
  assert.deepEqual(params, ["%nablus%", "%nablus%", "%nablus%"]);
  const all = participants.listDirectory({}, offline).toSQL();
  assert.equal(all.sql.includes("where"), false, all.sql);
});
