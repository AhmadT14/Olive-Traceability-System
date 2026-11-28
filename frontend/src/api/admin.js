import { request } from "./client";
import { USE_MOCKS } from "./config";
import {
  adminParticipantsMock,
  batchStatsMock,
  delayStatsMock,
  delaysMock,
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
// Filters, all optional: reason (part of it), minMinutes, transporter.
export async function getDelays(filters = {}) {
  if (USE_MOCKS) return delaysMock(filters);
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v !== "" && v != null),
  ).toString();
  return request(`/admin/delays${query ? `?${query}` : ""}`, { auth: true });
}

// Every role grant and revocation on the registry, newest first:
// { changes: [{ action, role, address, by, txHash, blockNumber, at }] },
// action "granted" or "revoked", role FARMER ... RETAILER or ADMIN.
// `address` limits it to one wallet.
export async function getRoleChanges(address) {
  if (USE_MOCKS) return roleChangesMock(address);
  const query = address ? `?address=${encodeURIComponent(address)}` : "";
  return request(`/admin/role-changes${query}`, { auth: true });
}

// Ends every session of this wallet that started before the call. 204.
export async function signOutParticipant(address) {
  if (USE_MOCKS) return signOutParticipantMock(address);
  return post(`/admin/participants/${encodeURIComponent(address)}/sign-out`);
}

// Takes the role change payload and sends only address, role and action.
// Returns { address, role, action, transaction }.
export async function prepareRoleChange({ address, role, action }) {
  const body = { address, role, action };
  if (USE_MOCKS) return prepareRoleChangeMock(body);
  return post("/admin/participants/prepare-role-change", body);
}

// Body: the same payload plus txHash. `profile` only for a registration.
// Returns { address, action, role, txHash, roles, profileStored }.
export async function confirmRoleChange(payload, txHash) {
  const body = { ...payload, txHash };
  const result = USE_MOCKS
    ? await confirmRoleChangeMock(body)
    : await post("/admin/participants/confirm-role-change", body);
  forgetParticipant(payload.address);
  return result;
}
