import { batchCustody } from "../chain/contracts.js";
import {
  checkCanClaimBatch,
  checkCanConfirmReceipt,
  checkCanCreateBatch,
  checkCanInitiateHandover,
  checkCanPostForPickup,
  getNextStageRole,
  getNextStage,
  isAvailable,
} from "../chain/checks.js";
import { getBatch, hasRole } from "../chain/reader.js";
import { config } from "../config.js";
import {
  AppError,
  badRequest,
  conflict,
  forbidden,
  internalError,
  notFound,
} from "../errors.js";
import { notRoleCode } from "../errorCodes.js";
import { computeRecordHash } from "../hashing/canonical.js";
import * as batchEventRepository from "../db/repositories/batchEvent.repository.js";
import * as participantRepository from "../db/repositories/participant.repository.js";
import * as transporterJobRepository from "../db/repositories/transporterJob.repository.js";
import { farmPreparationSchema } from "../validation/batch.schemas.js";
import { batchIdSchema } from "../validation/common.schemas.js";
import {
  exporterListingSchema,
  importerListingSchema,
  millListingSchema,
  storageListingSchema,
} from "../validation/listing.schemas.js";
import { parseBatchIdFromBody, parseBody } from "../validation/parse.js";
import { receiptSchemas } from "../validation/receipt.schemas.js";
import {
  prepareOilDeliverySchema,
  prepareOilPickupSchema,
  prepareOliveDeliverySchema,
  prepareOlivePickupSchema,
} from "../validation/transporter.schemas.js";
import { sameAddress } from "../chain/addresses.js";
import { batchExists } from "../chain/enums.js";
import { requireOwnStoredAttachments } from "./attachmentCheck.service.js";
import { saveDraft } from "./drafts.js";
import { prepareTransaction } from "./transaction.js";
import { quantityWarningsFor } from "./quantityWarnings.js";

const LISTINGS = {
  mill: {
    schema: millListingSchema,
    role: "MILL",
    roleError: "caller is not a mill",
    stage: "Mill",
    stageError: "batch is not at the mill stage",
    hashStage: "mill_oil",
    detailsType: "mill_outgoing",
    intakeType: "mill_intake",
    intakeError: "no mill intake recorded off-chain for this batch yet",
    failureMessage: "chain read failed",
  },
  storage: {
    schema: storageListingSchema,
    role: "STORAGE",
    roleError: "caller is not a storage facility",
    stage: "Storage",
    stageError: "batch is not at the storage stage",
    hashStage: "storage_outgoing",
    detailsType: "storage_outgoing",
    intakeType: "storage_intake",
    intakeError: "no storage intake recorded off-chain for this batch yet",
    failureMessage: "storage listing preparation failed",
  },
  exporter: {
    schema: exporterListingSchema,
    role: "EXPORTER",
    roleError: "caller is not an exporter",
    stage: "Exporter",
    stageError: "batch is not at the exporter stage",
    hashStage: "exporter_outgoing",
    detailsType: "exporter_outgoing",
    intakeType: "exporter_intake",
    intakeError: "no exporter intake recorded off-chain for this batch yet",
    failureMessage: "chain read failed",
  },
  importer: {
    schema: importerListingSchema,
    role: "IMPORTER",
    roleError: "caller is not an importer",
    stage: "Importer",
    stageError: "batch is not at the importer stage",
    hashStage: "importer_outgoing",
    detailsType: "importer_outgoing",
    intakeType: "importer_intake",
    intakeError: "no importer intake recorded off-chain for this batch yet",
    failureMessage: "chain read failed",
  },
};

// Checks a farmer's new batch, hashes its record and returns an unsigned createBatch transaction.
export async function prepareBatch(user, body) {
  const {
    batchId,
    destinationAddress: rawDestinationAddress,
    ...record
  } = parseBody(farmPreparationSchema, body);
  const destinationAddress = rawDestinationAddress.toLowerCase();

  try {
    const farmer = await hasRole("FARMER", user.address);
    const existingBatch = await getBatch(batchId);
    const check = checkCanCreateBatch({
      role: farmer ? "FARMER" : null,
      batchExists: batchExists(existingBatch),
    });

    if (!check.allowed) {
      throw new AppError(farmer ? 409 : 403, check.reason, {
        code: check.code,
      });
    }

    const [destination, destinationHasRole] = await Promise.all([
      participantRepository.findAvailability(destinationAddress),
      hasRole("MILL", destinationAddress),
    ]);
    if (!destination) {
      throw badRequest(
        "DESTINATION_NOT_REGISTERED",
        "destination must be a registered participant",
      );
    }
    if (!destinationHasRole) {
      throw badRequest(
        "DESTINATION_WRONG_ROLE",
        "destination must have MILL role",
      );
    }
    if (!isAvailable(destination.availability)) {
      throw conflict(
        "DESTINATION_UNAVAILABLE",
        "destination is marked unavailable",
      );
    }

    await requireOwnStoredAttachments(record, user.address);
    const dataHash = computeRecordHash("farm", record);
    const data = batchCustody.interface.encodeFunctionData("createBatch", [
      batchId,
      destinationAddress,
      dataHash,
    ]);

    const transaction = await prepareTransaction(
      user,
      config.BATCH_CUSTODY_ADDRESS,
      data,
    );
    await saveDraft(user, batchId, "farm", record, dataHash);

    return {
      batchId,
      destinationAddress,
      destinationRole: "MILL",
      dataHash,
      transaction,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("chain read failed", err);
  }
}

// Prepares a mill's postForPickup transaction.
export function prepareListing(user, body) {
  return prepareStageListing(user, body, LISTINGS.mill);
}

// Prepares a storage facility's postForPickup transaction.
export function prepareStorageListing(user, body) {
  return prepareStageListing(user, body, LISTINGS.storage);
}

// Prepares an exporter's postForPickup transaction.
export function prepareExporterListing(user, body) {
  return prepareStageListing(user, body, LISTINGS.exporter);
}

// Prepares an importer's postForPickup transaction.
export function prepareImporterListing(user, body) {
  return prepareStageListing(user, body, LISTINGS.importer);
}

// Checks a facility listing, hashes its record and returns an unsigned postForPickup transaction.
async function prepareStageListing(user, body, spec) {
  const {
    batchId,
    destinationAddress: rawDestinationAddress,
    ...record
  } = parseBody(spec.schema, body);
  const destinationAddress = rawDestinationAddress.toLowerCase();

  try {
    const [hasStageRole, batch] = await Promise.all([
      hasRole(spec.role, user.address),
      getBatch(batchId),
    ]);
    if (!hasStageRole) throw forbidden(notRoleCode(spec.role), spec.roleError);
    if (!batchExists(batch))
      throw notFound("BATCH_NOT_FOUND", "batch not found");
    if (batch.stage !== spec.stage)
      throw conflict("BATCH_WRONG_STAGE", spec.stageError);

    const check = checkCanPostForPickup({ batch, actor: user.address });
    if (!check.allowed) throw conflict(check.code, check.reason);

    if (spec.intakeType) {
      const intakeExists = await batchEventRepository.existsByBatchAndType(
        batchId,
        spec.intakeType,
      );
      if (!intakeExists)
        throw conflict("INTAKE_RECORD_MISSING", spec.intakeError);
    }

    const nextRole = getNextStageRole(batch.stage);
    const [destination, destinationHasRole] = await Promise.all([
      participantRepository.findAvailability(destinationAddress),
      hasRole(nextRole, destinationAddress),
    ]);
    if (!destination) {
      throw badRequest(
        "DESTINATION_NOT_REGISTERED",
        "destination must be a registered participant",
      );
    }
    if (!destinationHasRole) {
      throw badRequest(
        "DESTINATION_WRONG_ROLE",
        `destination must have ${nextRole} role`,
      );
    }
    if (!isAvailable(destination.availability)) {
      throw conflict(
        "DESTINATION_UNAVAILABLE",
        "destination is marked unavailable",
      );
    }

    await requireOwnStoredAttachments(record, user.address);
    const dataHash = computeRecordHash(spec.hashStage, record);
    const data = batchCustody.interface.encodeFunctionData("postForPickup", [
      batchId,
      destinationAddress,
      dataHash,
    ]);

    const transaction = await prepareTransaction(
      user,
      config.BATCH_CUSTODY_ADDRESS,
      data,
    );
    await saveDraft(user, batchId, spec.detailsType, record, dataHash);

    return {
      batchId,
      destinationAddress,
      destinationRole: nextRole,
      dataHash,
      transaction,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError(spec.failureMessage, err);
  }
}

// Checks a transporter's pickup, hashes its record and returns an unsigned claimBatch transaction.
export async function prepareClaim(user, body) {
  const batchId = parseBatchIdFromBody(body);

  try {
    const [transporter, batch] = await Promise.all([
      hasRole("TRANSPORTER", user.address),
      getBatch(batchId),
    ]);
    if (!transporter)
      throw forbidden("NOT_TRANSPORTER", "caller is not a transporter");
    if (!batchExists(batch))
      throw notFound("BATCH_NOT_FOUND", "batch not found");

    const check = checkCanClaimBatch({
      batch,
      actor: user.address,
      role: "TRANSPORTER",
    });
    if (!check.allowed) throw conflict(check.code, check.reason);

    const self = await participantRepository.findAvailability(
      user.address.toLowerCase(),
    );
    if (self && !isAvailable(self.availability)) {
      throw conflict(
        "TRANSPORTER_UNAVAILABLE",
        "transporter is marked unavailable",
      );
    }

    const job = await transporterJobRepository.findClaimableForTransporter(
      batchId,
      user.address.toLowerCase(),
    );
    if (!job)
      throw conflict("NO_OPEN_JOB", "no open transporter job for this batch");

    const productType = batch.stage === "Farm" ? "olive" : "oil";
    const schema =
      productType === "olive"
        ? prepareOlivePickupSchema
        : prepareOilPickupSchema;
    const parsed = parseBody(schema, body);

    const { batchId: _batchId, ...record } = parsed;
    await requireOwnStoredAttachments(record, user.address);
    const dataHash = computeRecordHash(`transporter_${productType}`, record);
    const data = batchCustody.interface.encodeFunctionData("claimBatch", [
      batchId,
      dataHash,
    ]);

    const transaction = await prepareTransaction(
      user,
      config.BATCH_CUSTODY_ADDRESS,
      data,
    );
    await saveDraft(
      user,
      batchId,
      `transporter_${productType}_pickup`,
      record,
      dataHash,
    );

    return {
      batchId,
      productType,
      dataHash,
      transaction,
      quantityWarnings: await quantityWarningsFor(
        batchId,
        `transporter_${productType}_pickup`,
        record,
      ),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("chain read failed", err);
  }
}

// Checks a transporter's delivery, hashes its record and returns an unsigned initiateHandover transaction.
export async function prepareHandover(user, body) {
  const batchId = parseBatchIdFromBody(body);

  try {
    const [transporter, batch] = await Promise.all([
      hasRole("TRANSPORTER", user.address),
      getBatch(batchId),
    ]);
    if (!transporter)
      throw forbidden("NOT_TRANSPORTER", "caller is not a transporter");
    if (!batchExists(batch))
      throw notFound("BATCH_NOT_FOUND", "batch not found");

    const expectedRole = getNextStageRole(batch.stage);
    const check = checkCanInitiateHandover({
      batch,
      actor: user.address,
      role: "TRANSPORTER",
      targetRole: expectedRole,
    });
    if (!check.allowed) throw conflict(check.code, check.reason);

    const schema =
      batch.stage === "Farm"
        ? prepareOliveDeliverySchema
        : prepareOilDeliverySchema;
    const parsed = parseBody(schema, body);
    const { targetAddress, batchId: _batchId, ...record } = parsed;

    const [job, targetHasNextRole] = await Promise.all([
      transporterJobRepository.findClaimedForTransporter(
        batchId,
        user.address.toLowerCase(),
      ),
      hasRole(expectedRole, targetAddress),
    ]);
    if (job.length === 0) {
      throw conflict(
        "NO_CLAIMED_JOB",
        "transporter has no claimed job for this batch",
      );
    }
    if (!sameAddress(job[0].destinationParty, targetAddress)) {
      throw badRequest(
        "TARGET_NOT_DESTINATION",
        "target must match the destination selected for this job",
      );
    }
    if (!targetHasNextRole) {
      throw badRequest(
        "TARGET_WRONG_ROLE",
        `target must have ${expectedRole} role`,
      );
    }

    const productType = batch.stage === "Farm" ? "olive" : "oil";
    await requireOwnStoredAttachments(record, user.address);
    const dataHash = computeRecordHash(
      `transporter_${productType}_outgoing`,
      record,
    );
    const data = batchCustody.interface.encodeFunctionData("initiateHandover", [
      batchId,
      targetAddress,
      dataHash,
    ]);

    const transaction = await prepareTransaction(
      user,
      config.BATCH_CUSTODY_ADDRESS,
      data,
    );
    await saveDraft(
      user,
      batchId,
      `transporter_${productType}_delivery`,
      record,
      dataHash,
    );

    return {
      batchId,
      targetAddress,
      productType,
      dataHash,
      transaction,
      quantityWarnings: await quantityWarningsFor(
        batchId,
        `transporter_${productType}_delivery`,
        record,
      ),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("handover preparation failed", err);
  }
}

// Checks a receipt by the next stage, hashes its record and returns an unsigned confirmReceipt transaction.
export async function prepareReceipt(user, body) {
  const batchId = parseBatchIdFromBody(body);

  try {
    const batch = await getBatch(batchId);
    if (!batchExists(batch))
      throw notFound("BATCH_NOT_FOUND", "batch not found");

    const receivingStage = getNextStage(batch.stage);
    const receipt = receivingStage && receiptSchemas[receivingStage];
    if (!receipt) {
      throw conflict(
        "RECEIPT_NOT_DEFINED_FOR_STAGE",
        `receipt schema is not defined for stage ${batch.stage}`,
      );
    }

    const expectedRole = getNextStageRole(batch.stage);
    if (!expectedRole)
      throw conflict("BATCH_AT_FINAL_STAGE", "batch is already at final stage");

    const roleValid = await hasRole(expectedRole, user.address);
    if (!roleValid) {
      throw forbidden(
        notRoleCode(expectedRole),
        `caller is not a ${expectedRole.toLowerCase()}`,
      );
    }

    const check = checkCanConfirmReceipt({ batch, actor: user.address });
    if (!check.allowed) throw conflict(check.code, check.reason);

    const parsed = parseBody(
      receipt.schema.extend({ batchId: batchIdSchema }),
      body,
    );
    const { batchId: _batchId, ...record } = parsed;

    await requireOwnStoredAttachments(record, user.address);
    const dataHash = computeRecordHash(receipt.hashStage, record);
    const data = batchCustody.interface.encodeFunctionData("confirmReceipt", [
      batchId,
      dataHash,
    ]);

    const transaction = await prepareTransaction(
      user,
      config.BATCH_CUSTODY_ADDRESS,
      data,
    );
    await saveDraft(user, batchId, receipt.detailsType, record, dataHash);

    return {
      batchId,
      dataHash,
      transaction,
      quantityWarnings: await quantityWarningsFor(
        batchId,
        receipt.detailsType,
        record,
      ),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("receipt preparation failed", err);
  }
}
