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
  getReservationTtl,
  hasRole,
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

function withErrors(message, work) {
  return work().catch((err) => {
    if (err instanceof AppError) throw err;
    if (isUniqueViolation(err)) {
      throw conflict("reservation already recorded off-chain");
    }
    throw internalError(message, err);
  });
}

async function requireTransporter(user) {
  if (!(await hasRole("TRANSPORTER", user.address))) {
    throw forbidden("caller is not a transporter");
  }
}

async function requireAvailable(user) {
  const self = await participantRepository.findAvailability(
    user.address.toLowerCase(),
  );
  if (self && !isAvailable(self.availability)) {
    throw conflict("transporter is marked unavailable");
  }
}

async function findJob(jobId, status) {
  const job = await transporterJobRepository.findById(jobId);
  if (!job) throw notFound("job not found");
  if (job.status !== status) throw conflict(`job is not ${status}`);
  return job;
}

function prepareCall(user, functionName, batchId) {
  const data = batchCustody.interface.encodeFunctionData(functionName, [
    batchId,
  ]);
  return prepareTransaction(user, config.BATCH_CUSTODY_ADDRESS, data);
}

async function findReservableJob(jobId) {
  const job = await transporterJobRepository.findById(jobId);
  if (!job) throw notFound("job not found");
  if (job.status !== "available" && job.status !== "reserved") {
    throw conflict("job is not available");
  }
  return job;
}

async function readMinedEvents(txHash, batchId) {
  const decoded = await decodeCustodyTx(txHash);
  if (!decoded?.success) return [];
  return decoded.events.filter(
    (candidate) => candidate.topics[1] === id(batchId),
  );
}

function pickEvent(events, name) {
  const event = events.find((candidate) => candidate.name === name);
  if (!event) {
    throw notFound(`tx not found or has no ${name} event for this batch`);
  }
  return event;
}

async function findMinedEvent(txHash, name, batchId) {
  return pickEvent(await readMinedEvents(txHash, batchId), name);
}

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

export async function prepareReserve(user, rawId) {
  const jobId = parseJobId(rawId);

  return withErrors("job reservation failed", async () => {
    await requireTransporter(user);
    await requireAvailable(user);
    const job = await findReservableJob(jobId);

    const batch = await getBatch(job.batchId);
    const check = checkCanReserveBatch({ batch, role: "TRANSPORTER" });
    if (!check.allowed) throw conflict(check.reason);
    if (!sameAddress(batch.custodian, job.sourceParty)) {
      throw conflict("batch is no longer listed by this job's source");
    }

    const [transaction, ttl] = await Promise.all([
      prepareCall(user, "reserveBatch", job.batchId),
      getReservationTtl(),
    ]);
    return {
      id: jobId,
      batchId: job.batchId,
      transaction,
      reservedUntil: expectedReservationDeadline(ttl),
    };
  });
}

async function findJobOfBatch(batchId, transporter) {
  const job = await transporterJobRepository.findClaimableForTransporter(
    batchId,
    transporter.toLowerCase(),
  );
  if (!job) throw notFound("no open transporter job for this batch");
  return job;
}

function requireReleasable(batch, user) {
  const check = checkCanReleaseBatch({ batch, actor: user.address });
  if (check.allowed) return;
  throw batch.status === "Reserved"
    ? forbidden(check.reason)
    : conflict(check.reason);
}

export async function prepareRelease(user, rawId) {
  const jobId = parseJobId(rawId);

  return withErrors("job release failed", async () => {
    const job = await findJob(jobId, "reserved");
    requireReleasable(await getBatch(job.batchId), user);

    const transaction = await prepareCall(user, "releaseBatch", job.batchId);
    return { id: jobId, batchId: job.batchId, transaction };
  });
}

export async function prepareReleaseByBatch(user, rawBatchId) {
  const batchId = parseBatchId(rawBatchId);

  return withErrors("job release failed", async () => {
    const batch = await getBatch(batchId);
    requireReleasable(batch, user);

    const job = await transporterJobRepository.findReservedByBatchId(batchId);
    if (!job) await findJobOfBatch(batchId, batch.reservedBy);
    if (!job || !sameAddress(job.transporter, batch.reservedBy)) {
      throw conflict("job is not reserved");
    }

    const transaction = await prepareCall(user, "releaseBatch", batchId);
    return { id: job.id, batchId, transaction };
  });
}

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
      throw conflict("reserve event was not submitted by caller");
    }
    if (job.status === "reserved") {
      const released = events.find(
        (candidate) => candidate.name === "ReservationReleased",
      );
      if (
        !released ||
        !sameAddress(released.args.transporter, job.transporter)
      ) {
        throw conflict("job is not available");
      }
    }

    const batch = await getBatch(job.batchId);
    if (batch.status !== "Reserved" || !sameAddress(batch.reservedBy, wallet)) {
      throw conflict("batch is not reserved by caller on chain");
    }

    const updated = await recordReservation(job, {
      status: "reserved",
      transporter: wallet,
      reservedAt: new Date(),
      reserveTxHash: txHash,
    });
    if (updated.length === 0) throw conflict("job is not available");

    return getJobView(jobId);
  });
}

async function findCallerRelease(user, txHash, batchId) {
  const event = await findMinedEvent(txHash, "ReservationReleased", batchId);
  if (!sameAddress(event.args.releasedBy, user.address)) {
    throw forbidden("release event was not submitted by caller");
  }
  return String(event.args.transporter).toLowerCase();
}

async function recordRelease(jobId, batchId, transporter) {
  const batch = await getBatch(batchId);
  if (
    batch.status === "Reserved" &&
    sameAddress(batch.reservedBy, transporter)
  ) {
    throw conflict("batch was reserved again by that transporter");
  }

  const updated = await transporterJobRepository.releaseReservation(
    jobId,
    transporter,
  );
  if (updated.length === 0) {
    const job = await transporterJobRepository.findById(jobId);
    if (job?.status !== "available") {
      throw conflict("job is not reserved by that transporter");
    }
  }
  return getJobView(jobId);
}

export async function confirmRelease(user, rawId, body) {
  const jobId = parseJobId(rawId);
  const { txHash } = parseBody(reservationConfirmSchema, body);

  return withErrors("job release failed", async () => {
    const job = await transporterJobRepository.findById(jobId);
    if (!job) throw notFound("job not found");
    if (job.status !== "reserved" && job.status !== "available") {
      throw conflict("job is not reserved");
    }

    const transporter = await findCallerRelease(user, txHash, job.batchId);
    return recordRelease(jobId, job.batchId, transporter);
  });
}

export async function confirmReleaseByBatch(user, rawBatchId, body) {
  const batchId = parseBatchId(rawBatchId);
  const { txHash } = parseBody(reservationConfirmSchema, body);

  return withErrors("job release failed", async () => {
    const transporter = await findCallerRelease(user, txHash, batchId);
    const job = await findJobOfBatch(batchId, transporter);
    return recordRelease(job.id, batchId, transporter);
  });
}
