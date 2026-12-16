import { batchExists } from "../chain/enums.js";
import { getBatch, hasAdminRole } from "../chain/reader.js";
import { countByStage } from "../chain/stageCounts.js";
import { AppError, forbidden, internalError } from "../errors.js";
import * as batchRepository from "../db/repositories/batch.repository.js";
import * as deliveryRepository from "../db/repositories/delivery.repository.js";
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
