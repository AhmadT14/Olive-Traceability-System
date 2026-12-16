import { getBatch, hasRole } from "../chain/reader.js";
import {
  AppError,
  conflict,
  forbidden,
  internalError,
  isUniqueViolation,
  notFound,
} from "../errors.js";
import { notRoleCode } from "../errorCodes.js";
import {
  EventNotFoundError,
  HashMismatchError,
  verifyRecordAgainstChain,
} from "../hashing/verify.js";
import * as batchEventRepository from "../db/repositories/batchEvent.repository.js";
import * as transporterJobRepository from "../db/repositories/transporterJob.repository.js";
import { runInTransaction } from "../db/repositories/unitOfWork.js";
import { parseBatchId, parseBody, parseTxHash } from "../validation/parse.js";
import { receiptSchemas } from "../validation/receipt.schemas.js";
import { sameAddress } from "../chain/addresses.js";
import { batchExists } from "../chain/enums.js";
import { confirmDraft } from "./drafts.js";

// Verifies a facility's mined receipt against its record, then saves it.
export async function recordReceipt(user, rawBatchId, body) {
  const batchId = parseBatchId(rawBatchId);
  const txHash = parseTxHash(body?.txHash);

  let definition;
  try {
    const batch = await getBatch(batchId);
    if (!batchExists(batch))
      throw notFound("BATCH_NOT_FOUND", "batch not found");

    if (batch.stage === "Mill") {
      throw conflict(
        "RECEIPT_NOT_DEFINED_FOR_STAGE",
        "the mill saves its receipt with POST /batches/:id/mill-intake",
      );
    }
    definition = receiptSchemas[batch.stage];
    if (!definition) {
      throw conflict(
        "RECEIPT_NOT_DEFINED_FOR_STAGE",
        `receipt persistence is not defined for stage ${batch.stage}`,
      );
    }
    if (
      batch.status !== "Claimed" ||
      !sameAddress(batch.custodian, user.address)
    ) {
      throw conflict(
        "NOT_RECEIPT_CUSTODIAN",
        "caller is not the confirmed receipt custodian",
      );
    }
    if (!(await hasRole(definition.role, user.address))) {
      throw forbidden(
        notRoleCode(definition.role),
        `caller is not a ${definition.role.toLowerCase()}`,
      );
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("chain read failed", err);
  }

  const record = parseBody(definition.schema, body);

  let decoded;
  let dataHash;
  try {
    ({ decoded, computedHash: dataHash } = await verifyRecordAgainstChain(
      definition.hashStage,
      txHash,
      batchId,
      record,
    ));
  } catch (err) {
    if (err instanceof HashMismatchError) {
      throw conflict(
        "HASH_MISMATCH",
        "record does not match the on-chain hash",
      );
    }
    if (err instanceof EventNotFoundError) {
      throw notFound(
        "TX_EVENT_NOT_FOUND",
        "tx not found or has no ReceiptConfirmed event for this batch",
      );
    }
    throw internalError("chain read failed", err);
  }

  await writeReceipt({
    wallet: user.address,
    batchId,
    txHash,
    record,
    decoded,
    dataHash,
    detailsType: definition.detailsType,
  });
  return { batchId, txHash, stage: definition.hashStage };
}

// Saves a receipt record and completes the delivering transport job.
export async function writeReceipt({
  wallet,
  batchId,
  txHash,
  record,
  decoded,
  dataHash,
  detailsType,
}) {
  try {
    if (await batchEventRepository.existsByTxHash(txHash)) {
      throw conflict(
        "RECORD_ALREADY_RECORDED",
        "event details already recorded",
      );
    }

    const receipt = decoded?.events.find(
      (event) =>
        event.name === "ReceiptConfirmed" &&
        sameAddress(event.args.newCustodian, wallet),
    );
    if (!receipt) {
      throw conflict(
        "TX_NOT_FROM_CALLER",
        "receipt event was not submitted by caller",
      );
    }

    const jobs =
      await transporterJobRepository.findPendingHandoverForDestination(
        batchId,
        wallet.toLowerCase(),
      );
    if (jobs.length === 0) {
      throw conflict(
        "NO_PENDING_HANDOVER",
        "no transporter handover is pending for this batch",
      );
    }

    await runInTransaction(async (exec) => {
      await batchEventRepository.insert(
        {
          eventTxHash: txHash,
          batchId,
          contractEvent: "ReceiptConfirmed",
          detailsType,
          payloadVersion: 1,
          details: record,
        },
        exec,
      );

      const updated = await transporterJobRepository.transition(
        jobs[0].id,
        "handover_pending",
        { status: "completed", receiptTxHash: txHash },
        exec,
      );
      if (updated.length === 0)
        throw conflict("JOB_STATE_CHANGED", "job state changed");
      await confirmDraft(wallet, batchId, dataHash, txHash, exec);
    });
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (isUniqueViolation(err)) {
      throw conflict(
        "RECORD_ALREADY_RECORDED",
        "event details already recorded",
      );
    }
    throw internalError("db write failed", err);
  }
}
