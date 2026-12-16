import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  sql,
} from "drizzle-orm";
import { db } from "../db.js";
import { likePattern } from "./like.js";
import {
  batchEvents,
  participantProfiles,
  transporterJobs,
} from "../schema.js";

const DELIVERY_TYPES = [
  "transporter_olive_delivery",
  "transporter_oil_delivery",
];

const delayMinutes = sql`(case when ${batchEvents.details}->>'delay_minutes' ~ '^[0-9]+(\\.[0-9]+)?$' then (${batchEvents.details}->>'delay_minutes')::double precision end)`;
const delayReason = sql`nullif(trim(${batchEvents.details}->>'delay_reason'), '')`;
const delayLocation = sql`nullif(trim(${batchEvents.details}->>'delay_location'), '')`;
const delayPlace = sql`nullif(trim(${batchEvents.details}->>'delay_place'), '')`;
const delayReasonOther = sql`nullif(trim(${batchEvents.details}->>'delay_reason_other'), '')`;
const delayLocationOther = sql`nullif(trim(${batchEvents.details}->>'delay_location_other'), '')`;
const delayLatitude =
  sql`(case when jsonb_typeof(${batchEvents.details}->'delay_latitude') = 'number' then (${batchEvents.details}->>'delay_latitude')::double precision end)`.mapWith(
    Number,
  );
const delayLongitude =
  sql`(case when jsonb_typeof(${batchEvents.details}->'delay_longitude') = 'number' then (${batchEvents.details}->>'delay_longitude')::double precision end)`.mapWith(
    Number,
  );

const isDelivery = inArray(batchEvents.detailsType, DELIVERY_TYPES);
const isDelayed = sql`${delayMinutes} > 0`;

const handoverJob = and(
  eq(transporterJobs.batchId, batchEvents.batchId),
  eq(transporterJobs.handoverTxHash, batchEvents.eventTxHash),
);

function delayConditions({ reason, minMinutes, transporter }) {
  const conditions = [isDelivery, isDelayed];
  if (reason) conditions.push(ilike(delayReason, likePattern(reason)));
  if (minMinutes !== undefined) conditions.push(gte(delayMinutes, minMinutes));
  if (transporter)
    conditions.push(eq(transporterJobs.transporter, transporter));
  return and(...conditions);
}

export async function countDelayedDeliveries(filters = {}, exec = db) {
  const [row] = await exec
    .select({ total: count() })
    .from(batchEvents)
    .leftJoin(transporterJobs, handoverJob)
    .where(delayConditions(filters));
  return row?.total ?? 0;
}

export function listDelayedDeliveries(
  { limit, offset = 0, ...filters } = {},
  exec = db,
) {
  let query = exec
    .select({
      batchId: batchEvents.batchId,
      txHash: batchEvents.eventTxHash,
      recordedAt: batchEvents.recordedAt,
      delayMinutes: sql`${delayMinutes}`.mapWith(Number),
      delayReason: sql`${delayReason}`,
      delayLocation: sql`${delayLocation}`,
      delayReasonOther: sql`${delayReasonOther}`,
      delayLocationOther: sql`${delayLocationOther}`,
      delayPlace: sql`${delayPlace}`,
      delayLatitude,
      delayLongitude,
      transporter: transporterJobs.transporter,
    })
    .from(batchEvents)
    .leftJoin(transporterJobs, handoverJob)
    .where(delayConditions(filters))
    .orderBy(desc(batchEvents.recordedAt), asc(batchEvents.eventTxHash))
    .$dynamic();
  if (limit !== undefined) query = query.limit(limit);
  if (offset > 0) query = query.offset(offset);
  return query;
}

export function summarizeDelays(exec = db) {
  return exec
    .select({
      deliveries: sql`count(*)`.mapWith(Number),
      delayed: sql`count(*) filter (where ${isDelayed})`.mapWith(Number),
      totalMinutes:
        sql`coalesce(sum(${delayMinutes}) filter (where ${isDelayed}), 0)`.mapWith(
          Number,
        ),
      averageMinutes:
        sql`coalesce(avg(${delayMinutes}) filter (where ${isDelayed}), 0)`.mapWith(
          Number,
        ),
      maxMinutes: sql`coalesce(max(${delayMinutes}), 0)`.mapWith(Number),
    })
    .from(batchEvents)
    .where(isDelivery);
}

export function countDelaysByReason(exec = db) {
  const reason = sql`coalesce(lower(${delayReason}), 'unspecified')`;
  return exec
    .select({
      reason: sql`${reason}`,
      count: sql`count(*)`.mapWith(Number),
      totalMinutes: sql`sum(${delayMinutes})`.mapWith(Number),
    })
    .from(batchEvents)
    .where(and(isDelivery, isDelayed))
    .groupBy(reason)
    .orderBy(sql`count(*) desc`, reason);
}

export function countDelaysByTransporter(exec = db) {
  return exec
    .select({
      address: transporterJobs.transporter,
      name: participantProfiles.name,
      count: sql`count(*)`.mapWith(Number),
      totalMinutes: sql`sum(${delayMinutes})`.mapWith(Number),
    })
    .from(batchEvents)
    .leftJoin(transporterJobs, handoverJob)
    .leftJoin(
      participantProfiles,
      eq(participantProfiles.walletAddress, transporterJobs.transporter),
    )
    .where(and(isDelivery, isDelayed))
    .groupBy(transporterJobs.transporter, participantProfiles.name)
    .orderBy(sql`sum(${delayMinutes}) desc`, transporterJobs.transporter);
}
