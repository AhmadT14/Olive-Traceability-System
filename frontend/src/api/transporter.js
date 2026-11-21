import { request } from "./client";
import { USE_MOCKS } from "./config";
import {
  transporterJobsMock,
  completedJobsMock,
  prepareClaimMock,
  saveClaimMock,
  prepareHandoverMock,
  saveHandoverMock,
  prepareReserveMock,
  saveReserveMock,
  prepareReleaseMock,
  saveReleaseMock,
  reservedJobIdMock,
} from "../mocks/batches";

const enc = encodeURIComponent;

// { jobs: [{ id, status, batchId, stage, source, destination,
// outgoingDetails, reservedAt, createdAt }] }. Open jobs any transporter may
// reserve. A reserved job is not on the board.
export async function getTransporterJobs() {
  if (USE_MOCKS) return transporterJobsMock();
  return request("/transporter-jobs", { auth: true });
}

// Same shape: the caller's jobs still in progress, status "reserved",
// "claimed" or "handover_pending".
export async function getMyTransporterJobs() {
  if (USE_MOCKS) return transporterJobsMock({ mine: true });
  return request("/transporter-jobs?mine=true", { auth: true });
}

// The caller's completed jobs, newest first, same job shape.
// Needs from backend: no route lists these yet, so only the mock has them.
// `available` is false on the real API and the page says so.
export async function getCompletedTransporterJobs() {
  if (USE_MOCKS) return { ...(await completedJobsMock()), available: true };
  return { jobs: [], available: false };
}

// Body: batchId and the pickup record fields.
export async function prepareClaim(body) {
  if (USE_MOCKS) return prepareClaimMock(body);
  return request("/batches/prepare-claim", {
    method: "POST",
    body,
    auth: true,
  });
}

// Body: txHash and the same pickup record fields sent to prepare.
export async function saveClaim(batchId, body) {
  if (USE_MOCKS) return saveClaimMock(batchId, body);
  return request(`/batches/${enc(batchId)}/transporter-claim`, {
    method: "POST",
    body,
    auth: true,
  });
}

// Body: batchId, targetAddress (the job destination) and the delivery fields.
export async function prepareHandover(body) {
  if (USE_MOCKS) return prepareHandoverMock(body);
  return request("/batches/prepare-handover", {
    method: "POST",
    body,
    auth: true,
  });
}

// Body: txHash and the same delivery record fields sent to prepare.
export async function saveHandover(batchId, body) {
  if (USE_MOCKS) return saveHandoverMock(batchId, body);
  return request(`/batches/${enc(batchId)}/transporter-handover`, {
    method: "POST",
    body,
    auth: true,
  });
}

// Reserving and releasing have no record: prepare, sign, then send the hash.
// Prepare returns { id, batchId, transaction }; the saves return the job.

export async function prepareReserve(jobId) {
  if (USE_MOCKS) return prepareReserveMock(jobId);
  return request(`/transporter-jobs/${enc(jobId)}/prepare-reserve`, {
    method: "POST",
    auth: true,
  });
}

export async function saveReserve(jobId, txHash) {
  if (USE_MOCKS) return saveReserveMock(jobId, { txHash });
  return request(`/transporter-jobs/${enc(jobId)}/reserve`, {
    method: "POST",
    body: { txHash },
    auth: true,
  });
}

// For the transporter who reserved the job or the facility that listed it.
export async function prepareRelease(jobId) {
  if (USE_MOCKS) return prepareReleaseMock(jobId);
  return request(`/transporter-jobs/${enc(jobId)}/prepare-release`, {
    method: "POST",
    auth: true,
  });
}

export async function saveRelease(jobId, txHash) {
  if (USE_MOCKS) return saveReleaseMock(jobId, { txHash });
  return request(`/transporter-jobs/${enc(jobId)}/reserve`, {
    method: "DELETE",
    body: { txHash },
    auth: true,
  });
}

// The id of a batch's reserved job, for the facility that listed it, or null.
// Needs from backend: no route gives a facility this id, so the real API
// returns { available: false } and the page says so.
export async function getReservedJobId(batchId) {
  if (USE_MOCKS) {
    return { jobId: await reservedJobIdMock(batchId), available: true };
  }
  return { jobId: null, available: false };
}
