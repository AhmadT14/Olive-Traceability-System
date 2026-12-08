import { id } from "ethers";
import { getEventsByActor, hasAdminRole } from "../chain/reader.js";
import { AppError, forbidden, internalError } from "../errors.js";
import * as batchRepository from "../db/repositories/batch.repository.js";
import {
  pageOf,
  parsePageQuery,
  parseWalletAddress,
} from "../validation/parse.js";
import { verifyBatch } from "./verification.service.js";

const PARALLEL_CHECKS = 4;

// Verifies batches a few at a time and maps each event's tx hash to its check.
async function checkBatches(batchIds) {
  const checks = new Map();
  let next = 0;
  // Takes the next batch and verifies it until none are left.
  async function worker() {
    while (next < batchIds.length) {
      const batchId = batchIds[next];
      next += 1;
      const { events } = await verifyBatch(batchId);
      for (const event of events) {
        checks.set(event.txHash.toLowerCase(), event);
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL_CHECKS, batchIds.length) }, worker),
  );
  return checks;
}

// Lists the custody events a wallet performed, with their integrity, for admins.
export async function listParticipantEvents(user, rawAddress, query) {
  const address = parseWalletAddress(rawAddress);
  const page = parsePageQuery(query);

  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("NOT_ADMIN", "caller is not a registry admin");
    }

    const [events, idRows] = await Promise.all([
      getEventsByActor(address),
      batchRepository.listIds(),
    ]);
    const batchIds = new Map(
      idRows.map(({ batchId }) => [id(batchId).toLowerCase(), batchId]),
    );
    const known = events
      .filter((event) => batchIds.has(event.batchTopic))
      .map((event) => ({ ...event, batchId: batchIds.get(event.batchTopic) }));
    const shown = pageOf(known, page);
    const checks = await checkBatches([
      ...new Set(shown.map((event) => event.batchId)),
    ]);

    return {
      total: known.length,
      events: shown.map((event) => {
        const stored = checks.get(event.txHash);
        return {
          batchId: event.batchId,
          eventName: event.name,
          txHash: event.txHash,
          blockNumber: event.blockNumber,
          at: event.blockTime.toISOString(),
          recordedAt: stored ? stored.recordedAt : null,
          integrity: stored ? stored.integrity.status : null,
        };
      }),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("participant event lookup failed", err);
  }
}
