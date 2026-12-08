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
import * as batchRepository from "../db/repositories/batch.repository.js";
import * as batchEventRepository from "../db/repositories/batchEvent.repository.js";
import * as participantRepository from "../db/repositories/participant.repository.js";
import * as transporterJobRepository from "../db/repositories/transporterJob.repository.js";
import { runInTransaction } from "../db/repositories/unitOfWork.js";
import { createBatchSchema } from "../validation/batch.schemas.js";
import { txHashSchema } from "../validation/common.schemas.js";
import {
  exporterListingSchema,
  importerListingSchema,
  millListingSchema,
  storageListingSchema,
} from "../validation/listing.schemas.js";
import { parseBatchId, parseBody } from "../validation/parse.js";
import { millReceiptSchema } from "../validation/receipt.schemas.js";
import { sameAddress } from "../chain/addresses.js";
import { batchExists, isListedForPickup } from "../chain/enums.js";
import { confirmDraft } from "./drafts.js";

const millIntakeSchema = millReceiptSchema.extend({ txHash: txHashSchema });

// Matches HASH_FIELDS.mill_oil exactly.
const millOutgoingSchema = millListingSchema
  .omit({ batchId: true, destinationAddress: true })
  .extend({ txHash: txHashSchema });

// Builds the record schema for a facility listing, keyed by txHash.
const stageListingSchema = (schema) =>
  schema
    .omit({ batchId: true, destinationAddress: true })
    .extend({ txHash: txHashSchema });

const LISTINGS = {
  storage: {
    schema: stageListingSchema(storageListingSchema),
    role: "STORAGE",
    roleError: "caller is not a storage facility",
    stage: "Storage",
    stageError: "batch is not listed by a storage facility",
    hashStage: "storage_outgoing",
  },
  exporter: {
    schema: stageListingSchema(exporterListingSchema),
    role: "EXPORTER",
    roleError: "caller is not an exporter",
    stage: "Exporter",
    stageError: "batch is not listed by an exporter",
    hashStage: "exporter_outgoing",
  },
  importer: {
    schema: stageListingSchema(importerListingSchema),
    role: "IMPORTER",
    roleError: "caller is not an importer",
    stage: "Importer",
    stageError: "batch is not listed by an importer",
    hashStage: "importer_outgoing",
  },
};

// Verifies a farmer's mined BatchCreated against its record, then saves it.
export async function recordFarmBatch(user, body) {
  const { txHash, batchId, ...record } = parseBody(createBatchSchema, body);

  try {
    if (!(await hasRole("FARMER", user.address))) {
      throw forbidden("NOT_FARMER", "caller is not a farmer");
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("chain read failed", err);
  }

  let decoded;
  let dataHash;
  try {
    ({ decoded, computedHash: dataHash } = await verifyRecordAgainstChain(
      "farm",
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
        "tx not found or has no BatchCreated event",
      );
    }
    throw internalError("chain read failed", err);
  }

  await writeFarmBatch({
    wallet: user.address,
    batchId,
    txHash,
    record,
    decoded,
    dataHash,
  });
  return { batchId, txHash };
}

// Saves a created batch, its farm record and its first transport job.
export async function writeFarmBatch({
  wallet,
  batchId,
  txHash,
  record,
  decoded,
  dataHash,
}) {
  try {
    const creation = decoded.events.find(
      (event) => event.name === "BatchCreated",
    );
    if (!creation || !sameAddress(creation.args.farmer, wallet)) {
      throw forbidden(
        "TX_NOT_FROM_CALLER",
        "batch transaction was not submitted by caller",
      );
    }

    const destinationParty = creation.args.destinationAddress?.toLowerCase();
    if (!destinationParty) {
      throw conflict(
        "NO_CHAIN_DESTINATION",
        "batch event has no on-chain destination",
      );
    }

    if (!(await participantRepository.exists(destinationParty))) {
      throw conflict(
        "DESTINATION_NOT_IN_DIRECTORY",
        "on-chain destination is missing from the participant directory",
      );
    }
    if (await batchRepository.existsById(batchId)) {
      throw conflict(
        "BATCH_ALREADY_RECORDED",
        "batch already recorded off-chain",
      );
    }

    await runInTransaction(async (exec) => {
      await batchRepository.insert(batchId, exec);
      await batchEventRepository.insert(
        {
          eventTxHash: txHash,
          batchId,
          contractEvent: "BatchCreated",
          detailsType: "farm",
          payloadVersion: 1,
          details: record,
        },
        exec,
      );
      await transporterJobRepository.insert(
        {
          batchId,
          sourceParty: wallet.toLowerCase(),
          destinationParty,
          status: "available",
          listingTxHash: txHash,
        },
        exec,
      );
      await confirmDraft(wallet, batchId, dataHash, txHash, exec);
    });
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (isUniqueViolation(err)) {
      throw conflict(
        "BATCH_ALREADY_RECORDED",
        "batch already recorded off-chain",
      );
    }
    throw internalError("db write failed", err);
  }
}

// Verifies a mill's mined receipt against its record, then saves it.
export async function recordMillIntake(user, rawBatchId, body) {
  const batchId = parseBatchId(rawBatchId);
  const { txHash, ...record } = parseBody(millIntakeSchema, body);

  try {
    const [mill, batch] = await Promise.all([
      hasRole("MILL", user.address),
      getBatch(batchId),
    ]);
    if (!mill) throw forbidden("NOT_MILL", "caller is not a mill");
    if (!batchExists(batch))
      throw notFound("BATCH_NOT_FOUND", "batch not found");
    if (
      batch.status !== "Created" ||
      batch.stage !== "Mill" ||
      !sameAddress(batch.custodian, user.address)
    ) {
      throw conflict(
        "NOT_RECEIPT_CUSTODIAN",
        "caller is not the confirmed receipt custodian",
      );
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("chain read failed", err);
  }

  let decoded;
  let dataHash;
  try {
    ({ decoded, computedHash: dataHash } = await verifyRecordAgainstChain(
      "mill_olive",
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

  await writeMillIntake({
    wallet: user.address,
    batchId,
    txHash,
    record,
    decoded,
    dataHash,
  });
  return { batchId, txHash };
}

// Saves a mill intake record and completes the delivering transport job.
export async function writeMillIntake({
  wallet,
  batchId,
  txHash,
  record,
  decoded,
  dataHash,
}) {
  try {
    if (!(await batchRepository.existsById(batchId))) {
      throw conflict(
        "BATCH_RECORD_MISSING",
        "batch has no off-chain create record yet",
      );
    }
    if (await batchEventRepository.existsByTxHash(txHash)) {
      throw conflict(
        "RECORD_ALREADY_RECORDED",
        "record already recorded off-chain",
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
          detailsType: "mill_intake",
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
        "record already recorded off-chain",
      );
    }
    throw internalError("db write failed", err);
  }
}

// Verifies a mill's mined listing against its record, then saves it.
export async function recordMillOutgoing(user, rawBatchId, body) {
  const batchId = parseBatchId(rawBatchId);
  const { txHash, ...record } = parseBody(millOutgoingSchema, body);

  try {
    const [mill, batch] = await Promise.all([
      hasRole("MILL", user.address),
      getBatch(batchId),
    ]);
    if (!mill) throw forbidden("NOT_MILL", "caller is not a mill");
    if (!batchExists(batch))
      throw notFound("BATCH_NOT_FOUND", "batch not found");
    if (batch.stage !== "Mill" || !isListedForPickup(batch)) {
      throw conflict(
        "BATCH_NOT_LISTED_BY_STAGE",
        "batch is not listed by a mill",
      );
    }
    if (!sameAddress(batch.custodian, user.address)) {
      throw forbidden("NOT_CUSTODIAN", "caller is not current custodian");
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("chain read failed", err);
  }

  let decoded;
  let dataHash;
  try {
    ({ decoded, computedHash: dataHash } = await verifyRecordAgainstChain(
      "mill_oil",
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
        "tx not found or has no BatchListed event for this batch",
      );
    }
    throw internalError("chain read failed", err);
  }

  await writeListing({
    wallet: user.address,
    batchId,
    txHash,
    record,
    decoded,
    dataHash,
    detailsType: "mill_outgoing",
  });
  return { batchId, txHash };
}

// Verifies and saves a storage facility's listing.
export function recordStorageOutgoing(user, rawBatchId, body) {
  return recordStageListing(user, rawBatchId, body, LISTINGS.storage);
}

// Verifies and saves an exporter's listing.
export function recordExporterOutgoing(user, rawBatchId, body) {
  return recordStageListing(user, rawBatchId, body, LISTINGS.exporter);
}

// Verifies and saves an importer's listing.
export function recordImporterOutgoing(user, rawBatchId, body) {
  return recordStageListing(user, rawBatchId, body, LISTINGS.importer);
}

// Verifies a facility's mined listing against its record, then saves it.
async function recordStageListing(user, rawBatchId, body, spec) {
  const batchId = parseBatchId(rawBatchId);
  const { txHash, ...record } = parseBody(spec.schema, body);

  try {
    const [hasStageRole, batch] = await Promise.all([
      hasRole(spec.role, user.address),
      getBatch(batchId),
    ]);
    if (!hasStageRole) throw forbidden(notRoleCode(spec.role), spec.roleError);
    if (!batchExists(batch))
      throw notFound("BATCH_NOT_FOUND", "batch not found");
    if (batch.stage !== spec.stage || !isListedForPickup(batch)) {
      throw conflict("BATCH_NOT_LISTED_BY_STAGE", spec.stageError);
    }
    if (!sameAddress(batch.custodian, user.address)) {
      throw forbidden("NOT_CUSTODIAN", "caller is not current custodian");
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("chain read failed", err);
  }

  let decoded;
  let dataHash;
  try {
    ({ decoded, computedHash: dataHash } = await verifyRecordAgainstChain(
      spec.hashStage,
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
        "tx not found or has no BatchListed event for this batch",
      );
    }
    throw internalError("chain read failed", err);
  }

  await writeListing({
    wallet: user.address,
    batchId,
    txHash,
    record,
    decoded,
    dataHash,
    detailsType: spec.hashStage,
  });
  return { batchId, txHash };
}

// Saves a facility listing record and opens its transport job.
export async function writeListing({
  wallet,
  batchId,
  txHash,
  record,
  decoded,
  dataHash,
  detailsType,
}) {
  const facility = detailsType.replace("_outgoing", "");
  try {
    const listing = decoded?.events.find(
      (event) =>
        event.name === "BatchListed" &&
        sameAddress(event.args.custodian, wallet),
    );
    if (!listing) {
      throw conflict(
        "TX_NOT_FROM_CALLER",
        "listing event was not submitted by caller",
      );
    }

    const destinationParty = listing.args.destinationAddress?.toLowerCase();
    if (!destinationParty) {
      throw conflict(
        "NO_CHAIN_DESTINATION",
        "listing event has no on-chain destination",
      );
    }

    const [destinationExists, intakeExists, batchRecorded, eventExists] =
      await Promise.all([
        participantRepository.exists(destinationParty),
        batchEventRepository.existsByBatchAndType(
          batchId,
          `${facility}_intake`,
        ),
        batchRepository.existsById(batchId),
        batchEventRepository.existsByTxHash(txHash),
      ]);
    if (!destinationExists) {
      throw conflict(
        "DESTINATION_NOT_IN_DIRECTORY",
        "on-chain destination is missing from the participant directory",
      );
    }
    if (!intakeExists) {
      throw conflict(
        "INTAKE_RECORD_MISSING",
        `no ${facility} intake recorded off-chain for this batch yet`,
      );
    }
    if (!batchRecorded) {
      throw conflict(
        "BATCH_RECORD_MISSING",
        "batch has no off-chain create record yet",
      );
    }
    if (eventExists)
      throw conflict(
        "RECORD_ALREADY_RECORDED",
        "record already recorded off-chain",
      );

    await runInTransaction(async (exec) => {
      await batchEventRepository.insert(
        {
          eventTxHash: txHash,
          batchId,
          contractEvent: "BatchListed",
          detailsType,
          payloadVersion: 1,
          details: record,
        },
        exec,
      );
      await transporterJobRepository.insert(
        {
          batchId,
          sourceParty: wallet.toLowerCase(),
          destinationParty,
          status: "available",
          listingTxHash: txHash,
        },
        exec,
      );
      await confirmDraft(wallet, batchId, dataHash, txHash, exec);
    });
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (isUniqueViolation(err)) {
      throw conflict(
        "RECORD_ALREADY_RECORDED",
        "record already recorded off-chain",
      );
    }
    throw internalError("db write failed", err);
  }
}
