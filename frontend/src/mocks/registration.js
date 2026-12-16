import { ApiError } from "../api/client";
import { pageOf } from "./paging";
import { PARTICIPANT_ROLES } from "../auth/roles";
import { detailKeys, profileFieldErrors } from "../forms/profileFields";
import { REGISTRY_CONTRACT, changeText, requireAdmin } from "./admin";
import { checkMockCertificate, checkMockCertificateFiles } from "./attachments";
import { mockCaller } from "./auth";
import { maybeFailOnce, minedMockTx, prepareMockTx } from "./batches";
import {
  mockApplications,
  mockRoles,
  saveMockApplications,
  saveMockProfile,
} from "./participants";

// The signup routes, with the backend's status codes and messages. Put
// "mock: fail save once" in the postal address to make the first approve
// fail (tests retry).

const STATUSES = ["pending", "approved", "rejected"];
const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

function invalid(fieldErrors) {
  throw new ApiError(422, "invalid payload", { formErrors: [], fieldErrors });
}

const newestFirst = (list) => [...list].reverse();

// Shape of GET /registration-applications/me.
export async function myApplicationMock() {
  await wait();
  const caller = mockCaller();
  const mine = newestFirst(mockApplications()).find((a) =>
    same(a.address, caller),
  );
  return { application: mine || null };
}

// Shape of POST /registration-applications.
export async function submitApplicationMock(body) {
  await wait();
  const caller = mockCaller();
  const {
    role,
    profile,
    licenseCertificate,
    certificateFiles = [],
  } = body || {};
  // Every field and every details key of the role is required (API.md).
  const fieldErrors = PARTICIPANT_ROLES.includes(role)
    ? profileFieldErrors(profile, role)
    : { role: ["Invalid role"] };
  if (profile && profile.details && PARTICIPANT_ROLES.includes(role)) {
    const keys = detailKeys([role]);
    const unknown = Object.keys(profile.details).filter(
      (k) => !keys.includes(k),
    );
    if (unknown.length) fieldErrors.details = ["Unknown details keys"];
  }
  if (Object.keys(fieldErrors).length) invalid(fieldErrors);
  if (mockRoles(caller).includes(role)) {
    throw new ApiError(409, "wallet already has this role");
  }
  checkMockCertificate(licenseCertificate);
  checkMockCertificateFiles(certificateFiles);
  const list = mockApplications();
  if (list.some((a) => same(a.address, caller) && a.status === "pending")) {
    throw new ApiError(
      409,
      "an application is already pending for this wallet",
    );
  }
  const application = {
    id: list.length + 1,
    address: caller,
    role,
    status: "pending",
    profile,
    licenseCertificate,
    certificateFiles,
    rejectionReason: null,
    reviewedBy: null,
    createdAt: new Date().toISOString(),
    reviewedAt: null,
  };
  saveMockApplications([...list, application]);
  return { application };
}

// Shape of GET /admin/registration-applications.
export async function applicationsMock(params = {}) {
  const { status } = params;
  await wait();
  requireAdmin();
  if (status && !STATUSES.includes(status)) {
    throw new ApiError(400, "invalid status filter");
  }
  const list = newestFirst(mockApplications());
  const chosen = status ? list.filter((a) => a.status === status) : list;
  return { applications: pageOf(chosen, params) };
}

// The pending application with this id; the backend's 400, 404 and 409.
function pendingApplication(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    throw new ApiError(400, "invalid application id");
  }
  const application = mockApplications().find((a) => a.id === id);
  if (!application) throw new ApiError(404, "application not found");
  if (application.status !== "pending") {
    throw new ApiError(409, `application is already ${application.status}`);
  }
  return application;
}

function update(id, changes) {
  const list = mockApplications().map((a) =>
    a.id === id ? { ...a, ...changes } : a,
  );
  saveMockApplications(list);
  return list.find((a) => a.id === id);
}

const grant = ({ address, role }) => ({ address, role, action: "register" });

// Shape of POST /admin/registration-applications/:id/prepare-approval.
export async function prepareApprovalMock(id) {
  await wait();
  requireAdmin();
  const application = pendingApplication(id);
  if (mockRoles(application.address).includes(application.role)) {
    throw new ApiError(409, "participant already has this role");
  }
  const change = grant(application);
  const data = prepareMockTx({
    kind: "role",
    address: application.address.toLowerCase(),
    role: application.role,
    action: "register",
    canonical: changeText(change),
  });
  return {
    ...change,
    transaction: { to: REGISTRY_CONTRACT, data, value: "0x0" },
  };
}

// Shape of POST /admin/registration-applications/:id/approve.
export async function approveApplicationMock(id, { txHash }) {
  await wait();
  requireAdmin();
  const application = pendingApplication(id);
  if (minedMockTx(txHash) !== changeText(grant(application))) {
    throw new ApiError(
      409,
      "transaction has no matching RoleGranted event from caller",
    );
  }
  maybeFailOnce({ notes: application.profile.address }, txHash);
  // An approval without files keeps any files already stored (API.md).
  const files = application.certificateFiles || [];
  saveMockProfile(application.address, {
    ...application.profile,
    ...(files.length > 0 && { certificateFiles: files }),
  });
  return {
    application: update(application.id, {
      status: "approved",
      reviewedBy: mockCaller(),
      reviewedAt: new Date().toISOString(),
    }),
  };
}

// Shape of POST /admin/registration-applications/:id/reject.
export async function rejectApplicationMock(id, { reason }) {
  await wait();
  requireAdmin();
  const text = String(reason || "").trim();
  if (text.length < 1 || text.length > 1000) {
    invalid({ reason: ["Reason must be 1 to 1000 characters"] });
  }
  const application = pendingApplication(id);
  return {
    application: update(application.id, {
      status: "rejected",
      rejectionReason: text,
      reviewedBy: mockCaller(),
      reviewedAt: new Date().toISOString(),
    }),
  };
}
