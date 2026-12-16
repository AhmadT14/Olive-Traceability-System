import { matchCreatedBatches } from "../chain/createdBatches.js";
import { batchExists, RoleNames } from "../chain/enums.js";
import {
  getBatch,
  getBatchCreatedEvents,
  hasAdminRole,
  hasRole,
} from "../chain/reader.js";
import { countByStage } from "../chain/stageCounts.js";
import { AppError, forbidden, internalError } from "../errors.js";
import * as batchEventRepository from "../db/repositories/batchEvent.repository.js";
import * as batchRepository from "../db/repositories/batch.repository.js";
import * as deliveryRepository from "../db/repositories/delivery.repository.js";
import * as participantRepository from "../db/repositories/participant.repository.js";
import * as transporterJobRepository from "../db/repositories/transporterJob.repository.js";
import { readRoles } from "./participant.service.js";
import { parseDelaysQuery, parsePageQuery } from "../validation/parse.js";

const CHAIN_READ_BATCH_SIZE = 25;

export async function countBatchesPerStage(user) {
  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("NOT_ADMIN", "caller is not a registry admin");
    }

    const rows = await batchRepository.listIds();
    const stages = [];
    for (let i = 0; i < rows.length; i += CHAIN_READ_BATCH_SIZE) {
      const chunk = rows.slice(i, i + CHAIN_READ_BATCH_SIZE);
      const batches = await Promise.all(
        chunk.map(({ batchId }) => getBatch(batchId)),
      );
      for (const batch of batches) {
        if (batchExists(batch)) stages.push(batch.stage);
      }
    }
    return { stages: countByStage(stages) };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("batch statistics lookup failed", err);
  }
}

async function requireAdmin(user) {
  if (!(await hasAdminRole(user.address))) {
    throw forbidden("NOT_ADMIN", "caller is not a registry admin");
  }
}

const oneDecimal = (value) => Math.round(value * 10) / 10;

export async function getDelayStatistics(user) {
  try {
    await requireAdmin(user);
    const [[summary], byReason, byTransporter] = await Promise.all([
      deliveryRepository.summarizeDelays(),
      deliveryRepository.countDelaysByReason(),
      deliveryRepository.countDelaysByTransporter(),
    ]);
    return {
      deliveries: summary.deliveries,
      delayed: summary.delayed,
      totalMinutes: summary.totalMinutes,
      averageMinutes: oneDecimal(summary.averageMinutes),
      maxMinutes: summary.maxMinutes,
      byReason,
      byTransporter: byTransporter.map((row) => ({
        address: row.address ?? null,
        name: row.name ?? null,
        count: row.count,
        totalMinutes: row.totalMinutes,
      })),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("delay statistics lookup failed", err);
  }
}

export async function listDelays(user, query) {
  const filters = parseDelaysQuery(query);
  const page = parsePageQuery(query);

  try {
    await requireAdmin(user);
    const [rows, total] = await Promise.all([
      deliveryRepository.listDelayedDeliveries({ ...filters, ...page }),
      deliveryRepository.countDelayedDeliveries(filters),
    ]);
    return {
      total,
      delays: rows.map((row) => ({
        batchId: row.batchId,
        txHash: row.txHash,
        transporter: row.transporter ?? null,
        delayMinutes: row.delayMinutes,
        delayReason: row.delayReason ?? null,
        delayLocation: row.delayLocation ?? null,
        delayReasonOther: row.delayReasonOther ?? null,
        delayLocationOther: row.delayLocationOther ?? null,
        delayPlace: row.delayPlace ?? null,
        delayLatitude: row.delayLatitude ?? null,
        delayLongitude: row.delayLongitude ?? null,
        recordedAt: row.recordedAt,
      })),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("delay lookup failed", err);
  }
}

const twoDecimals = (value) => Math.round(value * 100) / 100;

const quantityOf = (value) => {
  const text = typeof value === "string" ? value.trim() : value;
  if (text === "" || text === null || text === undefined) return 0;
  const number = Number(text);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

async function readInChunks(items, read) {
  const results = [];
  for (let i = 0; i < items.length; i += CHAIN_READ_BATCH_SIZE) {
    const chunk = items.slice(i, i + CHAIN_READ_BATCH_SIZE);
    results.push(...(await Promise.all(chunk.map(read))));
  }
  return results;
}

export async function getCreatedStatistics(user) {
  try {
    if (!(await hasRole("FARMER", user.address))) {
      throw forbidden("NOT_FARMER", "caller is not a farmer");
    }

    const events = await getBatchCreatedEvents(user.address);
    const records = await batchEventRepository.findFarmEventsByTxHashes(
      events.map((event) => event.txHash),
    );
    const created = matchCreatedBatches(events, records);
    const quantityByBatch = new Map(
      records.map((record) => [
        record.batchId,
        quantityOf(record.details?.quantity),
      ]),
    );
    const states = await readInChunks(created, ({ batchId }) =>
      getBatch(batchId),
    );

    const months = new Map();
    let kilograms = 0;
    for (const { batchId, createdAt } of created) {
      const quantity = quantityByBatch.get(batchId) ?? 0;
      kilograms += quantity;
      const month = createdAt ? createdAt.slice(0, 7) : null;
      if (!month) continue;
      const entry = months.get(month) ?? { month, batches: 0, kilograms: 0 };
      entry.batches += 1;
      entry.kilograms += quantity;
      months.set(month, entry);
    }

    return {
      total: created.length,
      kilograms: twoDecimals(kilograms),
      byMonth: [...months.values()]
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((entry) => ({
          ...entry,
          kilograms: twoDecimals(entry.kilograms),
        })),
      byStage: countByStage(
        states.filter(batchExists).map((state) => state.stage),
      ),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("created batch statistics lookup failed", err);
  }
}

export async function getReceivedStatistics(user) {
  try {
    const rows = await transporterJobRepository.countReceivedByMonth(
      user.address.toLowerCase(),
    );
    return {
      total: rows.reduce((sum, row) => sum + row.batches, 0),
      byMonth: rows.map((row) => ({
        month: row.month,
        detailsType: row.detailsType,
        batches: row.batches,
        quantity: twoDecimals(row.quantity),
      })),
    };
  } catch (err) {
    throw internalError("received batch statistics lookup failed", err);
  }
}

const LEGS = [
  { listingType: "farm", from: "FARMER", to: "MILL" },
  { listingType: "mill_outgoing", from: "MILL", to: "STORAGE" },
  { listingType: "storage_outgoing", from: "STORAGE", to: "EXPORTER" },
  { listingType: "exporter_outgoing", from: "EXPORTER", to: "IMPORTER" },
  { listingType: "importer_outgoing", from: "IMPORTER", to: "RETAILER" },
];

export async function getJobStatistics(user) {
  try {
    if (!(await hasRole("TRANSPORTER", user.address))) {
      throw forbidden("NOT_TRANSPORTER", "caller is not a transporter");
    }

    const rows = await transporterJobRepository.countJobsByListingType(
      user.address.toLowerCase(),
    );
    const byType = new Map(rows.map((row) => [row.listingType, row]));
    const routes = LEGS.map(({ listingType, from, to }) => {
      const row = byType.get(listingType);
      return {
        from,
        to,
        open: row?.open ?? 0,
        active: row?.active ?? 0,
        completed: row?.completed ?? 0,
      };
    });
    const unknown = rows
      .filter((row) => !LEGS.some((leg) => leg.listingType === row.listingType))
      .reduce(
        (sum, row) => ({
          open: sum.open + row.open,
          active: sum.active + row.active,
          completed: sum.completed + row.completed,
        }),
        { open: 0, active: 0, completed: 0 },
      );
    if (unknown.open + unknown.active + unknown.completed > 0) {
      routes.push({ from: null, to: null, ...unknown });
    }
    return { routes };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("job statistics lookup failed", err);
  }
}

export async function getParticipantStatistics(user) {
  try {
    await requireAdmin(user);

    const directory = await participantRepository.listDirectory();
    const roles = await readInChunks(directory, (row) =>
      readRoles(row.address),
    );
    const counts = new Map(RoleNames.map((role) => [role, 0]));
    let withoutRole = 0;
    for (const held of roles) {
      if (held.length === 0) withoutRole += 1;
      for (const role of held) {
        if (counts.has(role)) counts.set(role, counts.get(role) + 1);
      }
    }
    return {
      total: directory.length,
      withoutRole,
      byRole: RoleNames.map((role) => ({ role, count: counts.get(role) })),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("participant statistics lookup failed", err);
  }
}
