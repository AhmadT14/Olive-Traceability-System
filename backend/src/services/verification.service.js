import { getBatch, getBatchHistory } from "../chain/reader.js";
import { AppError, internalError, notFound } from "../errors.js";
import {
  EventNotFoundError,
  HashMismatchError,
  verifyRecordAgainstChain,
} from "../hashing/verify.js";
import { checkQuantities } from "../hashing/quantities.js";
import * as batchEventRepository from "../db/repositories/batchEvent.repository.js";
import { parseBatchId, parseBody } from "../validation/parse.js";
import { verifyBatchesSchema } from "../validation/batch.schemas.js";
import { batchExists } from "../chain/enums.js";
import { cachedAnswer } from "../chain/answerCache.js";
import { createAttachmentChecker } from "./attachmentCheck.service.js";

const VERIFIABLE_EVENT_TYPES = {
  farm: { stageKey: "farm", contractEvent: "BatchCreated" },
  transporter_olive_pickup: {
    stageKey: "transporter_olive",
    contractEvent: "BatchClaimed",
  },
  transporter_oil_pickup: {
    stageKey: "transporter_oil",
    contractEvent: "BatchClaimed",
  },
  transporter_olive_delivery: {
    stageKey: "transporter_olive_outgoing",
    contractEvent: "HandoverInitiated",
  },
  transporter_oil_delivery: {
    stageKey: "transporter_oil_outgoing",
    contractEvent: "HandoverInitiated",
  },
  mill_intake: { stageKey: "mill_olive", contractEvent: "ReceiptConfirmed" },
  mill_outgoing: { stageKey: "mill_oil", contractEvent: "BatchListed" },
  storage_intake: { stageKey: "storage", contractEvent: "ReceiptConfirmed" },
  storage_outgoing: {
    stageKey: "storage_outgoing",
    contractEvent: "BatchListed",
  },
  exporter_intake: {
    stageKey: "exporter_intake",
    contractEvent: "ReceiptConfirmed",
  },
  exporter_outgoing: {
    stageKey: "exporter_outgoing",
    contractEvent: "BatchListed",
  },
  importer_intake: { stageKey: "import", contractEvent: "ReceiptConfirmed" },
  importer_outgoing: {
    stageKey: "importer_outgoing",
    contractEvent: "BatchListed",
  },
  retailer_intake: { stageKey: "retail", contractEvent: "ReceiptConfirmed" },
};

const HASH_ARGS = {
  BatchCreated: "harvestDataHash",
  BatchListed: "outgoingDataHash",
  BatchClaimed: "intakeDataHash",
  HandoverInitiated: "outgoingDataHash",
  ReceiptConfirmed: "intakeDataHash",
};

// Lists chain events with a data hash that have no saved record.
function findMissingRecords(history, storedEvents) {
  const saved = new Set(
    storedEvents.map((event) => String(event.eventTxHash).toLowerCase()),
  );
  return history
    .filter((event) => {
      const hash = event.args?.[HASH_ARGS[event.name]];
      return hash && BigInt(hash) !== 0n && !saved.has(event.txHash);
    })
    .map(({ txHash, name, blockNumber }) => ({
      txHash,
      contractEvent: name,
      blockNumber,
    }));
}

// Checks one saved record against its on-chain hash and returns its integrity status.
async function verifyEvent(batchId, event) {
  const expected = VERIFIABLE_EVENT_TYPES[event.detailsType];
  if (!expected) {
    return {
      status: "unverifiable",
      reason: "no hash field definition for this event type",
    };
  }
  if (event.payloadVersion !== 1) {
    return { status: "unverifiable", reason: "unsupported payload version" };
  }
  if (event.contractEvent !== expected.contractEvent) {
    return {
      status: "metadata_mismatch",
      expectedEvent: expected.contractEvent,
    };
  }

  try {
    const result = await verifyRecordAgainstChain(
      expected.stageKey,
      event.eventTxHash,
      batchId,
      event.details,
    );
    return {
      status: "verified",
      onChainHash: result.onChainHash,
      computedHash: result.computedHash,
    };
  } catch (err) {
    if (err instanceof HashMismatchError) {
      return {
        status: "hash_mismatch",
        onChainHash: err.onChainHash,
        computedHash: err.computedHash,
      };
    }
    if (err instanceof EventNotFoundError) {
      return { status: "event_not_found_on_chain" };
    }
    throw err;
  }
}

// Checks every saved record and attachment of a batch and gives an overall integrity status.
export async function verifyBatch(rawBatchId, { cached = false } = {}) {
  const batchId = parseBatchId(rawBatchId);
  if (!cached) return checkBatch(batchId);
  return cachedAnswer(`verify:${batchId}`, () => checkBatch(batchId));
}

async function checkBatch(batchId) {
  let batch;
  try {
    batch = await getBatch(batchId);
  } catch (err) {
    throw internalError("chain read failed", err);
  }
  if (!batchExists(batch)) throw notFound("BATCH_NOT_FOUND", "batch not found");

  let storedEvents;
  try {
    storedEvents = await batchEventRepository.findByBatchId(batchId);
  } catch (err) {
    throw internalError("event details lookup failed", err);
  }

  try {
    const events = await Promise.all(
      storedEvents.map(async (event) => ({
        txHash: event.eventTxHash,
        contractEvent: event.contractEvent,
        detailsType: event.detailsType,
        payloadVersion: event.payloadVersion,
        recordedAt: event.recordedAt,
        details: event.details,
        integrity: await verifyEvent(batchId, event),
      })),
    );
    const checkAttachments = createAttachmentChecker();
    for (const event of events) {
      event.attachments = await checkAttachments(event.details);
    }
    const history = await getBatchHistory(batchId);
    const missingRecords = findMissingRecords(history, storedEvents);
    const statuses = events.flatMap((event) => [
      event.integrity.status,
      ...event.attachments.map((file) => file.status),
    ]);
    const integrityStatus = statuses.some((status) =>
      ["hash_mismatch", "metadata_mismatch", "mismatch"].includes(status),
    )
      ? "mismatch"
      : statuses.length > 0 &&
          missingRecords.length === 0 &&
          statuses.every((status) => status === "verified")
        ? "verified"
        : "incomplete";

    return {
      batch: { batchId, ...batch },
      integrityStatus,
      events,
      missingRecords,
      warnings: checkQuantities(events, history),
    };
  } catch (err) {
    throw internalError("chain verification failed", err);
  }
}

const PARALLEL_CHECKS = 4;

// Returns the integrity status of several batches, a few at a time.
export async function verifyBatches(body, { cached = false } = {}) {
  const { batchIds } = parseBody(verifyBatchesSchema, body);
  const results = new Array(batchIds.length);
  let next = 0;
  // Verifies the next batch until none are left.
  async function worker() {
    while (next < batchIds.length) {
      const index = next;
      next += 1;
      const batchId = batchIds[index];
      try {
        const { integrityStatus } = await verifyBatch(batchId, { cached });
        results[index] = { batchId, integrityStatus };
      } catch (err) {
        if (!(err instanceof AppError) || err.status !== 404) throw err;
        results[index] = { batchId, integrityStatus: "not_found" };
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL_CHECKS, batchIds.length) }, worker),
  );
  return { results };
}
