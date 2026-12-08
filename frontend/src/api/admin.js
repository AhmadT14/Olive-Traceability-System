import { queryOf, request } from "./client";
import { USE_MOCKS } from "./config";
import {
  adminParticipantsMock,
  batchStatsMock,
  delayStatsMock,
  delaysMock,
  participantEventsMock,
  roleChangesMock,
  signOutParticipantMock,
  prepareRoleChangeMock,
  confirmRoleChangeMock,
} from "../mocks/admin";
import { forgetParticipant } from "./participants";

function post(path, body) {
  return request(path, { method: "POST", body, auth: true });
}

// { participants: [{ address, name, location, availability, roles }] }.
// A participant whose roles were all revoked stays with roles: [].
export async function getAdminParticipants() {
  if (USE_MOCKS) return adminParticipantsMock();
  return request("/admin/participants", { auth: true });
}

// Batches per chain stage, in chain order: { stages: [{ stage, count }] }.
export async function getBatchStats() {
  if (USE_MOCKS) return batchStatsMock();
  return request("/admin/stats/batches", { auth: true });
}

// Transport delays from the delivery records: { deliveries, delayed,
// totalMinutes, averageMinutes, maxMinutes, byReason: [{ reason, count,
// totalMinutes }], byTransporter: [{ address, name, count, totalMinutes }] }.
export async function getDelayStats() {
  if (USE_MOCKS) return delayStatsMock();
  return request("/admin/stats/delays", { auth: true });
}

// The delayed deliveries, newest first: { delays: [{ batchId, txHash,
// transporter, delayMinutes, delayReason, delayLocation, recordedAt }] }.
// Filters, all optional: reason (part of it), minMinutes, transporter, plus
// limit and offset.
export async function getDelays(filters = {}) {
  if (USE_MOCKS) return delaysMock(filters);
  return request(`/admin/delays${queryOf(filters)}`, { auth: true });
}

// Every role grant and revocation on the registry, newest first:
// { changes: [{ action, role, address, by, txHash, blockNumber, at }] },
// action "granted" or "revoked", role FARMER ... RETAILER or ADMIN.
// `address` limits it to one wallet; `limit` and `offset` page it.
export async function getRoleChanges(params = {}) {
  if (USE_MOCKS) return roleChangesMock(params);
  return request(`/admin/role-changes${queryOf(params)}`, { auth: true });
}

// The chain steps this wallet took, newest first: { events: [{ batchId,
// eventName, txHash, blockNumber, at, recordedAt, integrity }] }. `integrity`
// is the check of that record, or null when none was saved.
export async function getParticipantEvents(address) {
  if (USE_MOCKS) return participantEventsMock(address);
  return request(`/admin/participants/${encodeURIComponent(address)}/events`, {
    auth: true,
  });
}

// Ends every session of this wallet that started before the call. 204.
export async function signOutParticipant(address) {
  if (USE_MOCKS) return signOutParticipantMock(address);
  return post(`/admin/participants/${encodeURIComponent(address)}/sign-out`);
}

// Takes the role change payload and sends only address, role, action and,
// for a registration, the optional licenseCertificate ({ name, sha256 }).
// Returns { address, role, action, transaction }.
export async function prepareRoleChange({
  address,
  role,
  action,
  licenseCertificate,
}) {
  const body = {
    address,
    role,
    action,
    ...(licenseCertificate && { licenseCertificate }),
  };
  if (USE_MOCKS) return prepareRoleChangeMock(body);
  return post("/admin/participants/prepare-role-change", body);
}

// Body: the same payload plus txHash. `profile` only for a registration.
// Returns { address, action, role, txHash, roles, profileStored }.
export async function confirmRoleChange(payload, txHash) {
  // The licence certificate goes to confirm inside `profile` only.
  const body = { ...payload, txHash };
  delete body.licenseCertificate;
  const result = USE_MOCKS
    ? await confirmRoleChangeMock(body)
    : await post("/admin/participants/confirm-role-change", body);
  forgetParticipant(payload.address);
  return result;
}
