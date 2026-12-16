import { ApiError } from "../api/client";
import { pageOf } from "./paging";
import { PARTICIPANT_ROLES } from "../auth/roles";
import { profileFieldErrors } from "../forms/profileFields";
import { mockCaller } from "./auth";
import {
  maybeFailOnce,
  minedMockTx,
  mockBatchStages,
  mockDeliveries,
  mockWalletEvents,
  prepareMockTx,
} from "./batches";
import {
  MOCK_ACCOUNTS,
  directoryMock,
  mockRoles,
  mockRoleChanges,
  saveMockProfile,
  storedProfile,
} from "./participants";

// The admin role routes, with the backend's status codes and messages. Put
// "mock: fail save once" in the postal address to make the first confirm
// fail (tests retry).

export const REGISTRY_CONTRACT = "0x5fbdb2315678afecb367f032d93f642f64180aa3";
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

export function requireAdmin() {
  if (mockCaller() !== MOCK_ACCOUNTS.admin) {
    throw new ApiError(403, "caller is not a registry admin");
  }
}

function invalid(fieldErrors) {
  throw new ApiError(422, "invalid payload", { formErrors: [], fieldErrors });
}

function checkIdentity({ address, role, action }) {
  const fieldErrors = {};
  if (!ADDRESS.test(address || "")) fieldErrors.address = ["Invalid address"];
  if (!PARTICIPANT_ROLES.includes(role)) fieldErrors.role = ["Invalid role"];
  if (action !== "register" && action !== "revoke") {
    fieldErrors.action = ["Invalid action"];
  }
  if (Object.keys(fieldErrors).length) invalid(fieldErrors);
}

export const changeText = ({ address, role, action }) =>
  `${action}:${role}:${address.toLowerCase()}`;

const STAGES = ["Farm", "Mill", "Storage", "Exporter", "Importer", "Retailer"];

// Shape of GET /admin/stats/batches: { stages: [{ stage, count }] } in chain
// order, zeros included.
export async function batchStatsMock() {
  await wait();
  requireAdmin();
  const stages = mockBatchStages();
  return {
    stages: STAGES.map((stage) => ({
      stage,
      count: stages.filter((s) => s === stage).length,
    })),
  };
}

// POST /admin/participants/:address/sign-out. The mock keeps no sessions, so
// it only checks the caller and the address.
export async function signOutParticipantMock(address) {
  await wait();
  requireAdmin();
  if (!ADDRESS.test(address || "")) throw new ApiError(400, "invalid address");
  return null;
}

// Shape of GET /admin/participants/:address/events.
export async function participantEventsMock(address) {
  await wait();
  requireAdmin();
  if (!ADDRESS.test(address || "")) throw new ApiError(400, "invalid address");
  return { events: mockWalletEvents(address) };
}

// Like the backend: a delay counts when delay_minutes is a number above 0,
// and reasons are grouped in lower case ("unspecified" when missing).
function delayedDeliveries() {
  return mockDeliveries()
    .map((d) => ({ ...d, minutes: Number(d.values.delay_minutes) }))
    .filter((d) => Number.isFinite(d.minutes) && d.minutes > 0);
}

const reasonOf = (d) =>
  String(d.values.delay_reason || "")
    .trim()
    .toLowerCase() || "unspecified";

function groupBy(list, keyOf) {
  const groups = new Map();
  for (const item of list) {
    const key = keyOf(item);
    const group = groups.get(key) || { count: 0, totalMinutes: 0 };
    group.count += 1;
    group.totalMinutes += item.minutes;
    groups.set(key, group);
  }
  return [...groups.entries()];
}

// Shape of GET /admin/stats/delays.
export async function delayStatsMock() {
  await wait();
  requireAdmin();
  const all = mockDeliveries();
  const delayed = delayedDeliveries();
  const total = delayed.reduce((sum, d) => sum + d.minutes, 0);
  return {
    deliveries: all.length,
    delayed: delayed.length,
    totalMinutes: total,
    averageMinutes: delayed.length
      ? Math.round((total / delayed.length) * 10) / 10
      : 0,
    maxMinutes: delayed.reduce((max, d) => Math.max(max, d.minutes), 0),
    byReason: groupBy(delayed, reasonOf)
      .map(([reason, g]) => ({ reason, ...g }))
      .sort((a, b) => b.count - a.count),
    byTransporter: groupBy(delayed, (d) => d.transporter.toLowerCase())
      .map(([address, g]) => ({
        address,
        name: storedProfile(address)?.name ?? null,
        ...g,
      }))
      .sort((a, b) => b.totalMinutes - a.totalMinutes),
  };
}

// Shape of GET /admin/delays, newest first, with the same filters.
export async function delaysMock(filters = {}) {
  const { reason, minMinutes, transporter } = filters;
  await wait();
  requireAdmin();
  const min =
    minMinutes === undefined || minMinutes === "" ? 0 : Number(minMinutes);
  if (!Number.isInteger(min) || min < 0) {
    throw new ApiError(400, "invalid delay filter");
  }
  const part = String(reason || "").toLowerCase();
  const delays = delayedDeliveries()
    .filter((d) => !part || reasonOf(d).includes(part))
    .filter((d) => d.minutes >= min)
    .filter(
      (d) =>
        !transporter ||
        d.transporter.toLowerCase() === transporter.toLowerCase(),
    )
    .sort((a, b) => String(b.recordedAt).localeCompare(a.recordedAt))
    .map((d) => ({
      batchId: d.batchId,
      txHash: d.txHash,
      transporter: d.transporter,
      delayMinutes: d.minutes,
      delayReason: d.values.delay_reason ?? null,
      delayReasonOther: d.values.delay_reason_other ?? null,
      delayLocation: d.values.delay_location ?? null,
      delayLocationOther: d.values.delay_location_other ?? null,
      delayPlace: d.values.delay_place ?? null,
      delayLatitude: d.values.delay_latitude ?? null,
      delayLongitude: d.values.delay_longitude ?? null,
      recordedAt: d.recordedAt,
    }));
  return { delays: pageOf(delays, filters) };
}

// Shape of GET /admin/role-changes, newest first, optionally one wallet.
export async function roleChangesMock(params = {}) {
  const { address } = params;
  await wait();
  requireAdmin();
  if (address && !ADDRESS.test(address)) {
    throw new ApiError(400, "invalid address");
  }
  const changes = mockRoleChanges()
    .filter(
      (c) => !address || c.address.toLowerCase() === address.toLowerCase(),
    )
    .reverse();
  return { changes: pageOf(changes, params) };
}

// Shape of GET /admin/participants.
export async function adminParticipantsMock() {
  await wait();
  requireAdmin();
  return { participants: directoryMock() };
}

// Shape of POST /admin/participants/prepare-role-change.
export async function prepareRoleChangeMock(body) {
  await wait();
  requireAdmin();
  checkIdentity(body);
  const { address, role, action } = body;
  const has = mockRoles(address).includes(role);
  if (action === "register" && has) {
    throw new ApiError(409, "participant already has this role");
  }
  if (action === "revoke" && !has) {
    throw new ApiError(409, "participant does not have this role");
  }
  const data = prepareMockTx({
    kind: "role",
    address: address.toLowerCase(),
    role,
    action,
    canonical: changeText(body),
  });
  return {
    address,
    role,
    action,
    transaction: { to: REGISTRY_CONTRACT, data, value: "0x0" },
  };
}

// The registry admins, kept between visits. The mock admin account is the
// owner and the only one at first.
const ADMINS_KEY = "olive_mock_admins";
const lower = (address) => String(address).toLowerCase();

export function loadMockAdmins() {
  try {
    const saved = JSON.parse(localStorage.getItem(ADMINS_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  return [lower(MOCK_ACCOUNTS.admin)];
}

export function setMockAdmins(list) {
  try {
    localStorage.setItem(ADMINS_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

// Shape of GET /admin/admins.
export async function adminsMock() {
  await wait();
  requireAdmin();
  return {
    admins: loadMockAdmins().map((address) => ({
      address,
      isOwner: address === lower(MOCK_ACCOUNTS.admin),
    })),
  };
}

// Shape of POST /admin/admins/prepare-change. The mock caller is the owner.
export async function prepareAdminChangeMock({ address, action }) {
  await wait();
  requireAdmin();
  if (!ADDRESS.test(address || "") || !["add", "remove"].includes(action)) {
    throw new ApiError(422, "invalid admin change");
  }
  const admins = loadMockAdmins();
  const is = admins.includes(lower(address));
  if (action === "add" && is) {
    throw new ApiError(409, "already an admin", undefined, "ALREADY_ADMIN");
  }
  if (action === "remove" && !is) {
    throw new ApiError(409, "not an admin", undefined, "DOES_NOT_HAVE_ROLE");
  }
  if (action === "remove" && lower(address) === lower(MOCK_ACCOUNTS.admin)) {
    throw new ApiError(
      409,
      "the owner cannot be removed",
      undefined,
      "OWNER_CANNOT_BE_REMOVED",
    );
  }
  const data = prepareMockTx({
    kind: "admin",
    address: lower(address),
    action,
    canonical: `${action}:${lower(address)}`,
  });
  return {
    address,
    action,
    transaction: { to: REGISTRY_CONTRACT, data, value: "0x0" },
  };
}

// Shape of POST /admin/participants/confirm-role-change.
export async function confirmRoleChangeMock(body) {
  await wait();
  requireAdmin();
  checkIdentity(body);
  const { address, role, action, txHash, profile } = body;
  // API.md: a registration needs every profile field and every details key
  // of the role.
  if (action === "register") {
    const errors = profileFieldErrors(profile, role);
    if (Object.keys(errors).length) invalid(errors);
  }
  if (minedMockTx(txHash) !== changeText(body)) {
    const eventName = action === "register" ? "RoleGranted" : "RoleRevoked";
    throw new ApiError(
      409,
      `transaction has no matching ${eventName} event from caller`,
    );
  }
  if (mockRoles(address).includes(role) !== (action === "register")) {
    throw new ApiError(409, "on-chain role state does not match the action");
  }
  if (action === "register") {
    maybeFailOnce({ notes: profile.address }, txHash);
    saveMockProfile(address, profile);
  }
  return {
    address,
    action,
    role,
    txHash,
    roles: mockRoles(address),
    profileStored: action === "register",
  };
}
