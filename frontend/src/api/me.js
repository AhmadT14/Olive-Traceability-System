import { queryOf, request } from "./client";
import { USE_MOCKS } from "./config";
import {
  myProfileMock,
  updateMyProfileMock,
  updateMyAvailabilityMock,
} from "../mocks/me";
import { forgetParticipant } from "./participants";
import {
  createdStatsMock,
  jobStatsMock,
  receivedStatsMock,
} from "../mocks/stats";
import {
  myBatchesMock,
  createdBatchesMock,
  receivedBatchesMock,
} from "../mocks/batches";

// { address, roles, profile: { name, contactPhone, email, address, location,
// availability, details, licenseCertificate } }. 404 when the wallet has no profile.
export async function getMyProfile() {
  if (USE_MOCKS) return myProfileMock();
  return request("/me/profile", { auth: true });
}

// Body: any of name, contactPhone, email, address, location, details,
// licenseCertificate (at least one). details is merged key by key. Returns the GET /me/profile shape.
export async function updateMyProfile(body) {
  const result = USE_MOCKS
    ? await updateMyProfileMock(body)
    : await request("/me/profile", { method: "PATCH", body, auth: true });
  forgetParticipant(result.address);
  return result;
}

// "available" or "unavailable". Returns { address, availability }.
export async function updateMyAvailability(availability) {
  const body = { availability };
  const result = USE_MOCKS
    ? await updateMyAvailabilityMock(body)
    : await request("/me/availability", { method: "PATCH", body, auth: true });
  forgetParticipant(result.address);
  return result;
}

// { holding, listedByMe, awaitingMyConfirmation }, each a list of chain states.
export async function getMyBatches() {
  if (USE_MOCKS) return myBatchesMock();
  return request("/me/batches", { auth: true });
}

// GET /me/batches/created: every batch the caller created as a farmer, newest
// first, with its current chain state plus harvestDate, quantity, olive_type,
// createdBlock and createdAt. Only batches saved through POST /batches are listed.
export async function getFarmerBatches() {
  if (USE_MOCKS) return createdBatchesMock();
  return request("/me/batches/created", { auth: true });
}

// Every batch whose receipt the caller confirmed and saved, newest first:
// { batches: [{ batchId, txHash, detailsType, receivedAt, quantityReceived }] }.
// `role` ("mill", "storage", ...) keeps only that role's receipts
// (detailsType "<role>_intake"), for a wallet with two facility roles.
export async function getReceivedBatches({ role } = {}) {
  const detailsType = role ? `${role}_intake` : undefined;
  if (USE_MOCKS) return receivedBatchesMock({ detailsType });
  return request(`/me/batches/received${queryOf({ detailsType })}`, {
    auth: true,
  });
}

// Totals counted on the server, for the Overview charts.
// Farmer: { total, kilograms, byMonth: [{ month, batches, kilograms }],
// byStage: [{ stage, count }] }, `month` as "YYYY-MM" (UTC).
export async function getCreatedStats() {
  if (USE_MOCKS) return createdStatsMock();
  return request("/me/stats/created", { auth: true });
}

// The caller's saved receipts: { total, byMonth: [{ month, detailsType,
// batches, quantity }] }, one entry per month and record type.
export async function getReceivedStats() {
  if (USE_MOCKS) return receivedStatsMock();
  return request("/me/stats/received", { auth: true });
}

// Transporter: { routes: [{ from, to, open, active, completed }] }, one
// entry per leg (from and to are roles, such as FARMER and MILL).
export async function getJobStats() {
  if (USE_MOCKS) return jobStatsMock();
  return request("/me/stats/jobs", { auth: true });
}
