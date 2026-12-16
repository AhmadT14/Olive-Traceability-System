import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../db.js";
import { likePattern } from "./like.js";
import {
  batchEvents,
  participantProfiles,
  transporterJobs,
} from "../schema.js";

const farmEvent = alias(batchEvents, "farm_event");
const farmJob = alias(transporterJobs, "farm_job");

const jobColumns = {
  id: transporterJobs.id,
  status: transporterJobs.status,
  batchId: transporterJobs.batchId,
  sourceParty: transporterJobs.sourceParty,
  destinationParty: transporterJobs.destinationParty,
  transporter: transporterJobs.transporter,
  listingTxHash: transporterJobs.listingTxHash,
  reservedAt: transporterJobs.reservedAt,
  createdAt: transporterJobs.createdAt,
};

export function insert(values, exec = db) {
  return exec.insert(transporterJobs).values(values);
}

export function findPendingHandoverForDestination(
  batchId,
  destinationParty,
  exec = db,
) {
  return exec
    .select({ id: transporterJobs.id })
    .from(transporterJobs)
    .where(
      and(
        eq(transporterJobs.batchId, batchId),
        eq(transporterJobs.destinationParty, destinationParty),
        eq(transporterJobs.status, "handover_pending"),
      ),
    )
    .limit(1);
}

export function findClaimedForTransporter(batchId, transporter, exec = db) {
  return exec
    .select({
      id: transporterJobs.id,
      destinationParty: transporterJobs.destinationParty,
    })
    .from(transporterJobs)
    .where(
      and(
        eq(transporterJobs.batchId, batchId),
        eq(transporterJobs.transporter, transporter),
        eq(transporterJobs.status, "claimed"),
      ),
    )
    .orderBy(desc(transporterJobs.createdAt))
    .limit(1);
}

export function findClaimedForHandover(
  batchId,
  transporter,
  destinationParty,
  exec = db,
) {
  return exec
    .select({ id: transporterJobs.id })
    .from(transporterJobs)
    .where(
      and(
        eq(transporterJobs.batchId, batchId),
        eq(transporterJobs.transporter, transporter),
        eq(transporterJobs.destinationParty, destinationParty),
        eq(transporterJobs.status, "claimed"),
      ),
    )
    .orderBy(desc(transporterJobs.createdAt))
    .limit(1);
}

// Atomically moves a job from one status to another. Returns the updated rows
// so the service can detect a concurrent transition (0 rows == state changed).
export function transition(id, fromStatus, patch, exec = db) {
  return exec
    .update(transporterJobs)
    .set(patch)
    .where(
      and(eq(transporterJobs.id, id), eq(transporterJobs.status, fromStatus)),
    )
    .returning({ id: transporterJobs.id });
}

export async function findById(id, exec = db) {
  const rows = await exec
    .select(jobColumns)
    .from(transporterJobs)
    .where(eq(transporterJobs.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function findClaimableForTransporter(
  batchId,
  transporter,
  exec = db,
) {
  const rows = await exec
    .select({
      id: transporterJobs.id,
      status: transporterJobs.status,
      transporter: transporterJobs.transporter,
    })
    .from(transporterJobs)
    .where(
      and(
        eq(transporterJobs.batchId, batchId),
        inArray(transporterJobs.status, ["available", "reserved"]),
      ),
    )
    .orderBy(
      sql`case when ${transporterJobs.transporter} = ${transporter} then 0 when ${transporterJobs.status} = 'available' then 1 else 2 end`,
      desc(transporterJobs.createdAt),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function findReservedByBatchId(batchId, exec = db) {
  const rows = await exec
    .select(jobColumns)
    .from(transporterJobs)
    .where(
      and(
        eq(transporterJobs.batchId, batchId),
        eq(transporterJobs.status, "reserved"),
      ),
    )
    .orderBy(desc(transporterJobs.createdAt), desc(transporterJobs.id))
    .limit(1);
  return rows[0] ?? null;
}

export function listReserved(exec = db) {
  return exec
    .select({
      id: transporterJobs.id,
      batchId: transporterJobs.batchId,
      transporter: transporterJobs.transporter,
    })
    .from(transporterJobs)
    .where(eq(transporterJobs.status, "reserved"))
    .orderBy(asc(transporterJobs.id));
}

export function releaseReservation(id, transporter, exec = db) {
  return exec
    .update(transporterJobs)
    .set({
      status: "available",
      transporter: null,
      reservedAt: null,
      reserveTxHash: null,
    })
    .where(
      and(
        eq(transporterJobs.id, id),
        eq(transporterJobs.status, "reserved"),
        eq(transporterJobs.transporter, transporter),
      ),
    )
    .returning({ id: transporterJobs.id });
}

export function listActiveForTransporter(transporter, exec = db) {
  return exec
    .select(jobColumns)
    .from(transporterJobs)
    .where(
      and(
        eq(transporterJobs.transporter, transporter),
        inArray(transporterJobs.status, [
          "reserved",
          "claimed",
          "handover_pending",
        ]),
      ),
    )
    .orderBy(desc(transporterJobs.createdAt));
}

export function listCompletedForTransporter(transporter, exec = db) {
  return exec
    .select(jobColumns)
    .from(transporterJobs)
    .where(
      and(
        eq(transporterJobs.transporter, transporter),
        eq(transporterJobs.status, "completed"),
      ),
    )
    .orderBy(desc(transporterJobs.createdAt), desc(transporterJobs.id));
}

const withReceiptAndFarm = (query) =>
  query
    .innerJoin(
      batchEvents,
      and(
        eq(batchEvents.batchId, transporterJobs.batchId),
        eq(batchEvents.eventTxHash, transporterJobs.receiptTxHash),
      ),
    )
    .leftJoin(
      farmEvent,
      and(
        eq(farmEvent.batchId, transporterJobs.batchId),
        eq(farmEvent.detailsType, "farm"),
      ),
    )
    .leftJoin(
      farmJob,
      and(
        eq(farmJob.batchId, transporterJobs.batchId),
        eq(farmJob.listingTxHash, farmEvent.eventTxHash),
      ),
    )
    .leftJoin(
      participantProfiles,
      eq(participantProfiles.walletAddress, farmJob.sourceParty),
    );

function receivedConditions(party, query, detailsType) {
  const conditions = [
    eq(transporterJobs.destinationParty, party),
    eq(transporterJobs.status, "completed"),
  ];
  if (detailsType) conditions.push(eq(batchEvents.detailsType, detailsType));
  if (query) {
    const pattern = likePattern(query);
    conditions.push(
      or(
        ilike(transporterJobs.batchId, pattern),
        ilike(participantProfiles.name, pattern),
        ilike(sql`${farmEvent.details}->>'olive_type'`, pattern),
      ),
    );
  }
  return and(...conditions);
}

export async function countReceivedByParty(
  party,
  { query, detailsType } = {},
  exec = db,
) {
  const [row] = await withReceiptAndFarm(
    exec.select({ total: count() }).from(transporterJobs),
  ).where(receivedConditions(party, query, detailsType));
  return row?.total ?? 0;
}

export function listReceivedByParty(
  party,
  { query: text, detailsType, limit, offset = 0 } = {},
  exec = db,
) {
  let query = withReceiptAndFarm(
    exec
      .select({
        batchId: transporterJobs.batchId,
        txHash: transporterJobs.receiptTxHash,
        receivedAt: batchEvents.recordedAt,
        detailsType: batchEvents.detailsType,
        details: batchEvents.details,
      })
      .from(transporterJobs),
  )
    .where(receivedConditions(party, text, detailsType))
    .orderBy(desc(batchEvents.recordedAt), desc(transporterJobs.id))
    .$dynamic();
  if (limit !== undefined) query = query.limit(limit);
  if (offset > 0) query = query.offset(offset);
  return query;
}

export function listAvailable(exec = db) {
  return exec
    .select(jobColumns)
    .from(transporterJobs)
    .where(eq(transporterJobs.status, "available"))
    .orderBy(desc(transporterJobs.createdAt), desc(transporterJobs.id));
}

const receivedQuantity = sql`(case when ${batchEvents.details}->>'quantity_received' ~ '^[0-9]+(\\.[0-9]+)?$' then (${batchEvents.details}->>'quantity_received')::double precision end)`;
const receivedMonth = sql`to_char(${batchEvents.recordedAt} at time zone 'UTC', 'YYYY-MM')`;

export function countReceivedByMonth(party, exec = db) {
  return exec
    .select({
      month: sql`${receivedMonth}`,
      detailsType: batchEvents.detailsType,
      batches: sql`count(*)`.mapWith(Number),
      quantity: sql`coalesce(sum(${receivedQuantity}), 0)`.mapWith(Number),
    })
    .from(transporterJobs)
    .innerJoin(
      batchEvents,
      and(
        eq(batchEvents.batchId, transporterJobs.batchId),
        eq(batchEvents.eventTxHash, transporterJobs.receiptTxHash),
      ),
    )
    .where(
      and(
        eq(transporterJobs.destinationParty, party),
        eq(transporterJobs.status, "completed"),
      ),
    )
    .groupBy(receivedMonth, batchEvents.detailsType)
    .orderBy(receivedMonth, batchEvents.detailsType);
}

const ACTIVE_STATUSES = ["reserved", "claimed", "handover_pending"];

export function countJobsByListingType(transporter, exec = db) {
  const mine = eq(transporterJobs.transporter, transporter);
  return exec
    .select({
      listingType: batchEvents.detailsType,
      open: sql`count(*) filter (where ${eq(transporterJobs.status, "available")})`.mapWith(
        Number,
      ),
      active:
        sql`count(*) filter (where ${and(mine, inArray(transporterJobs.status, ACTIVE_STATUSES))})`.mapWith(
          Number,
        ),
      completed:
        sql`count(*) filter (where ${and(mine, eq(transporterJobs.status, "completed"))})`.mapWith(
          Number,
        ),
    })
    .from(transporterJobs)
    .leftJoin(
      batchEvents,
      and(
        eq(batchEvents.batchId, transporterJobs.batchId),
        eq(batchEvents.eventTxHash, transporterJobs.listingTxHash),
      ),
    )
    .groupBy(batchEvents.detailsType);
}
