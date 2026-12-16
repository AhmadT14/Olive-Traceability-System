import { id } from "ethers";
import { sameAddress } from "../chain/addresses.js";
import {
  checkCanReleaseBatch,
  checkCanReserveBatch,
  isAvailable,
} from "../chain/checks.js";
import { batchCustody } from "../chain/contracts.js";
import {
  decodeCustodyTx,
  getBatch,
  getChainTimeMs,
  getReservationTtl,
  hasRole,
  isReservationBlocked,
} from "../chain/reader.js";
import { expectedReservationDeadline } from "../chain/reservations.js";
import { config } from "../config.js";
import {
  AppError,
  conflict,
  forbidden,
  internalError,
  isUniqueViolation,
  notFound,
} from "../errors.js";
import * as participantRepository from "../db/repositories/participant.repository.js";
import * as transporterJobRepository from "../db/repositories/transporterJob.repository.js";
import { runInTransaction } from "../db/repositories/unitOfWork.js";
import { reservationConfirmSchema } from "../validation/jobs.schemas.js";
import { parseBatchId, parseBody, parseJobId } from "../validation/parse.js";
import { getJobView } from "./jobs.service.js";
import { prepareTransaction } from "./transaction.js";

// Runs reservation work and maps unexpected errors to API errors.
function withErrors(message, work) {
  return work().catch((err) => {
    if (err instanceof AppError) throw err;
    if (isUniqueViolation(err)) {
      throw conflict(
        "RESERVATION_ALREADY_RECORDED",
        "reservation already recorded off-chain",
      );
    }
    throw internalError(message, err);
  });
}

// Requires the caller to hold the transporter role.
async function requireTransporter(user) {
  if (!(await hasRole("TRANSPORTER", user.address))) {
    throw forbidden("NOT_TRANSPORTER", "caller is not a transporter");
  }
}

// Requires the caller not to be marked unavailable.
async function requireAvailable(user) {
  const self = await participantRepository.findAvailability(
    user.address.toLowerCase(),
  );
  if (self && !isAvailable(self.availability)) {
    throw conflict(
      "TRANSPORTER_UNAVAILABLE",
      "transporter is marked unavailable",
    );
  }
}

// Loads a job and requires it to have the given status.
async function findJob(jobId, status) {
  const job = await transporterJobRepository.findById(jobId);
  if (!job) throw notFound("JOB_NOT_FOUND", "job not found");
  if (job.status !== status)
    throw conflict("JOB_WRONG_STATUS", `job is not ${status}`);
  return job;
}

// Prepares an unsigned BatchCustody call that takes only a batch ID.
function prepareCall(user, functionName, batchId) {
  const data = batchCustody.interface.encodeFunctionData(functionName, [
    batchId,
  ]);
  return prepareTransaction(user, config.BATCH_CUSTODY_ADDRESS, data);
}

// Loads a job that is available or reserved.
async function findReservableJob(jobId) {
  const job = await transporterJobRepository.findById(jobId);
  if (!job) throw notFound("JOB_NOT_FOUND", "job not found");
  if (job.status !== "available" && job.status !== "reserved") {
    throw conflict("JOB_NOT_AVAILABLE", "job is not available");
  }
  return job;
}

// Returns a mined transaction's custody events for one batch.
async function readMinedEvents(txHash, batchId) {
  const decoded = await decodeCustodyTx(txHash);
  if (!decoded?.success) return [];
  return decoded.events.filter(
    (candidate) => candidate.topics[1] === id(batchId),
  );
}

// Returns the named event, or a 404 if it is missing.
function pickEvent(events, name) {
  const event = events.find((candidate) => candidate.name === name);
  if (!event) {
    throw notFound(
      "TX_EVENT_NOT_FOUND",
      `tx not found or has no ${name} event for this batch`,
    );
  }
  return event;
}

// Returns the named event of a mined transaction for one batch.
async function findMinedEvent(txHash, name, batchId) {
  return pickEvent(await readMinedEvents(txHash, batchId), name);
}

// Saves a reservation on a job, first freeing an expired one if needed.
async function recordReservation(job, patch) {
  if (job.status === "available") {
    return transporterJobRepository.transition(job.id, "available", patch);
  }
  return runInTransaction(async (exec) => {
    const freed = await transporterJobRepository.releaseReservation(
      job.id,
      job.transporter,
      exec,
    );
    if (freed.length === 0) return freed;
    return transporterJobRepository.transition(
      job.id,
      "available",
      patch,
      exec,
    );
  });
}

// Checks a transporter can reserve a job and returns an unsigned reserveBatch transaction.
export async function prepareReserve(user, rawId) {
  const jobId = parseJobId(rawId);

  return withErrors("job reservation failed", async () => {
    await requireTransporter(user);
    await requireAvailable(user);
    const job = await findReservableJob(jobId);

    const [batch, blocked] = await Promise.all([
      getBatch(job.batchId),
      isReservationBlocked(job.batchId, user.address),
    ]);
    const check = checkCanReserveBatch({ batch, role: "TRANSPORTER", blocked });
    if (!check.allowed) throw conflict(check.code, check.reason);
    if (!sameAddress(batch.custodian, job.sourceParty)) {
      throw conflict(
        "BATCH_NO_LONGER_LISTED",
        "batch is no longer listed by this job's source",
      );
    }

    const [transaction, ttl, chainNowMs] = await Promise.all([
      prepareCall(user, "reserveBatch", job.batchId),
      getReservationTtl(),
      getChainTimeMs(),
    ]);
    return {
      id: jobId,
      batchId: job.batchId,
      transaction,
      reservedUntil: expectedReservationDeadline(ttl, chainNowMs),
    };
  });
}

// Finds a transporter's open job for a batch.
async function findJobOfBatch(batchId, transporter) {
  const job = await transporterJobRepository.findClaimableForTransporter(
    batchId,
    transporter.toLowerCase(),
  );
  if (!job)
    throw notFound("NO_OPEN_JOB", "no open transporter job for this batch");
  return job;
}

// Requires the caller to be allowed to release the batch's reservation.
function requireReleasable(batch, user) {
  const check = checkCanReleaseBatch({ batch, actor: user.address });
  if (check.allowed) return;
  throw batch.status === "Reserved"
    ? forbidden(check.code, check.reason)
    : conflict(check.code, check.reason);
}

// Returns an unsigned releaseBatch transaction for a reserved job.
export async function prepareRelease(user, rawId) {
  const jobId = parseJobId(rawId);

  return withErrors("job release failed", async () => {
    const job = await findJob(jobId, "reserved");
    requireReleasable(await getBatch(job.batchId), user);

    const transaction = await prepareCall(user, "releaseBatch", job.batchId);
    return { id: jobId, batchId: job.batchId, transaction };
  });
}

// Returns an unsigned releaseBatch transaction for a reserved batch.
export async function prepareReleaseByBatch(user, rawBatchId) {
  const batchId = parseBatchId(rawBatchId);

  return withErrors("job release failed", async () => {
    const batch = await getBatch(batchId);
    requireReleasable(batch, user);

    const job = await transporterJobRepository.findReservedByBatchId(batchId);
    if (!job) await findJobOfBatch(batchId, batch.reservedBy);
    if (!job || !sameAddress(job.transporter, batch.reservedBy)) {
      throw conflict("JOB_NOT_RESERVED", "job is not reserved");
    }

    const transaction = await prepareCall(user, "releaseBatch", batchId);
    return { id: job.id, batchId, transaction };
  });
}

// Verifies a mined BatchReserved by the caller and marks the job reserved.
export async function confirmReserve(user, rawId, body) {
  const jobId = parseJobId(rawId);
  const { txHash } = parseBody(reservationConfirmSchema, body);
  const wallet = user.address.toLowerCase();

  return withErrors("job reservation failed", async () => {
    await requireTransporter(user);
    const job = await findReservableJob(jobId);

    const events = await readMinedEvents(txHash, job.batchId);
    const event = pickEvent(events, "BatchReserved");
    if (!sameAddress(event.args.transporter, wallet)) {
      throw conflict(
        "TX_NOT_FROM_CALLER",
        "reserve event was not submitted by caller",
      );
    }
    if (job.status === "reserved") {
      const released = events.find(
        (candidate) => candidate.name === "ReservationReleased",
      );
      if (
        !released ||
        !sameAddress(released.args.transporter, job.transporter)
      ) {
        throw conflict("JOB_NOT_AVAILABLE", "job is not available");
      }
    }

    const batch = await getBatch(job.batchId);
    if (batch.status !== "Reserved" || !sameAddress(batch.reservedBy, wallet)) {
      throw conflict(
        "BATCH_NOT_RESERVED_BY_CALLER",
        "batch is not reserved by caller on chain",
      );
    }

    const updated = await recordReservation(job, {
      status: "reserved",
      transporter: wallet,
      reservedAt: new Date(),
      reserveTxHash: txHash,
    });
    if (updated.length === 0)
      throw conflict("JOB_NOT_AVAILABLE", "job is not available");

    return getJobView(jobId, user.address);
  });
}

// Finds the caller's mined ReservationReleased and returns the released transporter.
async function findCallerRelease(user, txHash, batchId) {
  const event = await findMinedEvent(txHash, "ReservationReleased", batchId);
  if (!sameAddress(event.args.releasedBy, user.address)) {
    throw forbidden(
      "TX_NOT_FROM_CALLER",
      "release event was not submitted by caller",
    );
  }
  return String(event.args.transporter).toLowerCase();
}

// Clears a job's reservation unless the same transporter reserved it again.
async function recordRelease(user, jobId, batchId, transporter) {
  const batch = await getBatch(batchId);
  if (
    batch.status === "Reserved" &&
    sameAddress(batch.reservedBy, transporter)
  ) {
    throw conflict(
      "BATCH_RESERVED_AGAIN",
      "batch was reserved again by that transporter",
    );
  }

  const updated = await transporterJobRepository.releaseReservation(
    jobId,
    transporter,
  );
  if (updated.length === 0) {
    const job = await transporterJobRepository.findById(jobId);
    if (job?.status !== "available") {
      throw conflict(
        "JOB_NOT_RESERVED_BY_TRANSPORTER",
        "job is not reserved by that transporter",
      );
    }
  }
  return getJobView(jobId, user.address);
}

// Verifies a mined release for a job and frees the job.
export async function confirmRelease(user, rawId, body) {
  const jobId = parseJobId(rawId);
  const { txHash } = parseBody(reservationConfirmSchema, body);

  return withErrors("job release failed", async () => {
    const job = await transporterJobRepository.findById(jobId);
    if (!job) throw notFound("JOB_NOT_FOUND", "job not found");
    if (job.status !== "reserved" && job.status !== "available") {
      throw conflict("JOB_NOT_RESERVED", "job is not reserved");
    }

    const transporter = await findCallerRelease(user, txHash, job.batchId);
    return recordRelease(user, jobId, job.batchId, transporter);
  });
}

// Verifies a mined release for a batch and frees its job.
export async function confirmReleaseByBatch(user, rawBatchId, body) {
  const batchId = parseBatchId(rawBatchId);
  const { txHash } = parseBody(reservationConfirmSchema, body);

  return withErrors("job release failed", async () => {
    const transporter = await findCallerRelease(user, txHash, batchId);
    const job = await findJobOfBatch(batchId, transporter);
    return recordRelease(user, job.id, batchId, transporter);
  });
}
