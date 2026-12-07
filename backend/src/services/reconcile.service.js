import { sameAddress } from "../chain/addresses.js";
import { getBatchHistory } from "../chain/reader.js";
import { verifyRecordAgainstChain } from "../hashing/verify.js";
import * as batchEventRepository from "../db/repositories/batchEvent.repository.js";
import * as pendingSaveRepository from "../db/repositories/pendingSave.repository.js";
import { receiptSchemas } from "../validation/receipt.schemas.js";
import {
  writeFarmBatch,
  writeListing,
  writeMillIntake,
} from "./batch.service.js";
import { writeReceipt } from "./receipt.service.js";
import { writeClaim, writeHandover } from "./transporter.service.js";
import { reconcilerStatus } from "./reconcilerStatus.js";
import { sweepReservations } from "./reservationSweep.service.js";

const BATCH_LIMIT = 50;

// Describes how to find and save the mined event for one kind of draft.
const save = (stageKey, event, sender, hash, write) => ({
  stageKey,
  event,
  sender,
  hash,
  write,
});
// Describes a listing draft saved from a BatchListed event.
const listing = (stageKey) =>
  save(stageKey, "BatchListed", "custodian", "outgoingDataHash", writeListing);
// Describes a receipt draft saved from a ReceiptConfirmed event.
const receipt = (stageKey) =>
  save(
    stageKey,
    "ReceiptConfirmed",
    "newCustodian",
    "intakeDataHash",
    writeReceipt,
  );

const SAVES = {
  farm: save(
    "farm",
    "BatchCreated",
    "farmer",
    "harvestDataHash",
    writeFarmBatch,
  ),
  mill_intake: save(
    "mill_olive",
    "ReceiptConfirmed",
    "newCustodian",
    "intakeDataHash",
    writeMillIntake,
  ),
  mill_outgoing: listing("mill_oil"),
  storage_outgoing: listing("storage_outgoing"),
  exporter_outgoing: listing("exporter_outgoing"),
  importer_outgoing: listing("importer_outgoing"),
};
for (const product of ["olive", "oil"]) {
  SAVES[`transporter_${product}_pickup`] = save(
    `transporter_${product}`,
    "BatchClaimed",
    "transporter",
    "intakeDataHash",
    writeClaim,
  );
  SAVES[`transporter_${product}_delivery`] = save(
    `transporter_${product}_outgoing`,
    "HandoverInitiated",
    "currentCustodian",
    "outgoingDataHash",
    writeHandover,
  );
}
for (const definition of Object.values(receiptSchemas)) {
  SAVES[definition.detailsType] ??= receipt(definition.hashStage);
}

// Tells whether a draft's record is for olives or oil.
const productTypeOf = (detailsType) =>
  detailsType.startsWith("transporter_oil_") ? "oil" : "olive";

// Finds the event in a batch's history with the draft's hash, sent by the draft's wallet.
function findMinedEvent(draft, spec, history) {
  return history.find(
    (event) =>
      event.name === spec.event &&
      String(event.args[spec.hash]).toLowerCase() ===
        draft.dataHash.toLowerCase() &&
      sameAddress(event.args[spec.sender], draft.walletAddress),
  );
}

// Marks a draft as failed with a reason.
function fail(draft, reason) {
  return pendingSaveRepository.resolve(draft.id, {
    status: "failed",
    failureReason: reason,
  });
}

// Settles a draft whose transaction is already saved: confirmed, or failed if another draft owns it.
async function settleSavedTx(draft, txHash) {
  const [owner] = await pendingSaveRepository.findByTxHash(txHash);
  if (owner) {
    await fail(draft, "details already saved from another draft");
    return "failed";
  }
  await pendingSaveRepository.resolve(draft.id, {
    status: "confirmed",
    txHash,
  });
  return "confirmed";
}

// Saves a draft once its transaction is mined, keeps it pending, or fails it after it expires.
async function reconcileDraft(draft, readHistory, expired) {
  const spec = SAVES[draft.detailsType];
  if (!spec) {
    await fail(draft, "unknown record type");
    return "failed";
  }

  try {
    const event = findMinedEvent(draft, spec, await readHistory(draft.batchId));
    if (!event) {
      if (!expired) return "pending";
      await fail(draft, "no matching transaction was mined");
      return "failed";
    }

    if (await batchEventRepository.existsByTxHash(event.txHash)) {
      return await settleSavedTx(draft, event.txHash);
    }

    const { decoded, computedHash } = await verifyRecordAgainstChain(
      spec.stageKey,
      event.txHash,
      draft.batchId,
      draft.payload,
    );
    await spec.write({
      wallet: draft.walletAddress,
      batchId: draft.batchId,
      txHash: event.txHash,
      record: draft.payload,
      decoded,
      dataHash: computedHash,
      detailsType: draft.detailsType,
      productType: productTypeOf(draft.detailsType),
    });
    return "confirmed";
  } catch (err) {
    if (!expired) return "pending";
    await fail(draft, err.message);
    return "failed";
  }
}

// Reconciles a batch of pending drafts and counts each outcome.
export async function reconcilePendingSaves({ maxAgeMs, now = Date.now() }) {
  const drafts = await pendingSaveRepository.listPending(BATCH_LIMIT);
  const histories = new Map();
  const readHistory = (batchId) => {
    if (!histories.has(batchId)) {
      histories.set(batchId, getBatchHistory(batchId));
    }
    return histories.get(batchId);
  };

  const counts = { confirmed: 0, failed: 0, pending: 0 };
  for (const draft of drafts) {
    const expired = now - new Date(draft.createdAt).getTime() > maxAgeMs;
    counts[await reconcileDraft(draft, readHistory, expired)] += 1;
  }
  return counts;
}

// Runs one reconciler pass and the reservation sweep, then records the result.
export async function runReconciler({ maxAgeMs }) {
  const errors = [];
  let counts;
  try {
    counts = await reconcilePendingSaves({ maxAgeMs });
  } catch (err) {
    errors.push(err);
  }
  try {
    const { freed, error } = await sweepReservations();
    if (freed > 0) reconcilerStatus.freed(freed);
    if (error) errors.push(error);
  } catch (err) {
    errors.push(err);
  }

  if (errors.length === 0) {
    reconcilerStatus.succeeded(counts);
    return;
  }
  reconcilerStatus.failed(errors[0], counts);
  for (const err of errors) console.error("reconciler run failed:", err);
}

// Runs the reconciler on an interval, one pass at a time, and returns a stop function.
export function startReconciler({ intervalMs, maxAgeMs }) {
  let current = null;
  reconcilerStatus.start(intervalMs);
  const timer = setInterval(() => {
    if (current) return;
    current = runReconciler({ maxAgeMs }).finally(() => {
      current = null;
    });
  }, intervalMs);
  return async () => {
    clearInterval(timer);
    await current;
  };
}
