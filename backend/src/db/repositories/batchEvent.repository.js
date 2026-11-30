import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../db.js";
import { likePattern } from "./like.js";
import {
  batchEvents,
  participantProfiles,
  transporterJobs,
} from "../schema.js";

function findByTxHash(txHash, exec = db) {
  return exec
    .select({ eventTxHash: batchEvents.eventTxHash })
    .from(batchEvents)
    .where(eq(batchEvents.eventTxHash, txHash))
    .limit(1);
}

export async function existsByTxHash(txHash, exec = db) {
  const rows = await findByTxHash(txHash, exec);
  return rows.length > 0;
}

function findByBatchAndType(batchId, detailsType, exec = db) {
  return exec
    .select({ eventTxHash: batchEvents.eventTxHash })
    .from(batchEvents)
    .where(
      and(
        eq(batchEvents.batchId, batchId),
        eq(batchEvents.detailsType, detailsType),
      ),
    )
    .limit(1);
}

export async function existsByBatchAndType(batchId, detailsType, exec = db) {
  const rows = await findByBatchAndType(batchId, detailsType, exec);
  return rows.length > 0;
}

export function insert(values, exec = db) {
  return exec.insert(batchEvents).values(values);
}

// Full rows, used by the integrity verification route.
export function findByBatchId(batchId, exec = db) {
  return exec
    .select()
    .from(batchEvents)
    .where(eq(batchEvents.batchId, batchId))
    .orderBy(asc(batchEvents.recordedAt), asc(batchEvents.eventTxHash));
}

// Projected rows, used by the history route.
export function findDetailsByBatchId(batchId, exec = db) {
  return exec
    .select({
      eventTxHash: batchEvents.eventTxHash,
      detailsType: batchEvents.detailsType,
      payloadVersion: batchEvents.payloadVersion,
      details: batchEvents.details,
      recordedAt: batchEvents.recordedAt,
    })
    .from(batchEvents)
    .where(eq(batchEvents.batchId, batchId))
    .orderBy(asc(batchEvents.recordedAt));
}

export function findByTxHashes(txHashes, exec = db) {
  if (txHashes.length === 0) return Promise.resolve([]);
  return exec
    .select({
      eventTxHash: batchEvents.eventTxHash,
      detailsType: batchEvents.detailsType,
      details: batchEvents.details,
    })
    .from(batchEvents)
    .where(inArray(batchEvents.eventTxHash, txHashes));
}

// The saved farm records among the given transaction hashes.
export function findFarmEventsByTxHashes(txHashes, exec = db) {
  if (txHashes.length === 0) return Promise.resolve([]);
  return exec
    .select({
      eventTxHash: batchEvents.eventTxHash,
      batchId: batchEvents.batchId,
      details: batchEvents.details,
    })
    .from(batchEvents)
    .where(
      and(
        eq(batchEvents.detailsType, "farm"),
        inArray(
          batchEvents.eventTxHash,
          txHashes.map((hash) => hash.toLowerCase()),
        ),
      ),
    );
}

function farmSearchConditions({ query, harvestFrom, harvestTo }) {
  const harvestDate = sql`${batchEvents.details}->>'harvest_date'`;
  const oliveType = sql`${batchEvents.details}->>'olive_type'`;
  const conditions = [eq(batchEvents.detailsType, "farm")];
  if (query) {
    const pattern = likePattern(query);
    conditions.push(
      or(
        ilike(batchEvents.batchId, pattern),
        ilike(oliveType, pattern),
        ilike(participantProfiles.name, pattern),
      ),
    );
  }
  if (harvestFrom) conditions.push(gte(harvestDate, harvestFrom));
  if (harvestTo) conditions.push(lte(harvestDate, harvestTo));
  return and(...conditions);
}

const withFarmer = (query) =>
  query
    .leftJoin(
      transporterJobs,
      and(
        eq(transporterJobs.batchId, batchEvents.batchId),
        eq(transporterJobs.listingTxHash, batchEvents.eventTxHash),
      ),
    )
    .leftJoin(
      participantProfiles,
      eq(participantProfiles.walletAddress, transporterJobs.sourceParty),
    );

export function searchFarmRecords(
  { limit, offset = 0, ...filters } = {},
  exec = db,
) {
  let search = withFarmer(
    exec
      .select({
        batchId: batchEvents.batchId,
        details: batchEvents.details,
        recordedAt: batchEvents.recordedAt,
        farmer: transporterJobs.sourceParty,
        farmName: participantProfiles.name,
      })
      .from(batchEvents),
  )
    .where(farmSearchConditions(filters))
    .orderBy(desc(batchEvents.recordedAt), asc(batchEvents.batchId))
    .$dynamic();
  if (limit !== undefined) search = search.limit(limit);
  if (offset > 0) search = search.offset(offset);
  return search;
}

export async function countFarmRecords(filters = {}, exec = db) {
  const [row] = await withFarmer(
    exec.select({ total: count() }).from(batchEvents),
  ).where(farmSearchConditions(filters));
  return row?.total ?? 0;
}
