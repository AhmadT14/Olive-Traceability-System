import { queryOf, request } from "./client";
import { USE_MOCKS } from "./config";
import {
  myApplicationMock,
  submitApplicationMock,
  applicationsMock,
  prepareApprovalMock,
  approveApplicationMock,
  rejectApplicationMock,
} from "../mocks/registration";
import { forgetParticipant } from "./participants";

// Signup. An application is { id, address, role, status, profile,
// licenseCertificate, rejectionReason, reviewedBy, createdAt, reviewedAt },
// with status "pending", "approved" or "rejected". licenseCertificate is
// { name, sha256 }, or null in old applications.

function post(path, body) {
  return request(path, { method: "POST", body, auth: true });
}

// The caller's latest application: { application } or { application: null }.
export async function getMyApplication() {
  if (USE_MOCKS) return myApplicationMock();
  return request("/registration-applications/me", { auth: true });
}

// Body: { role, profile, licenseCertificate }, profile as in
// confirm-role-change. licenseCertificate is { name, sha256 } of a PDF the
// same wallet uploaded with uploadAttachment.
// Returns { application }.
export async function submitApplication(body) {
  if (USE_MOCKS) return submitApplicationMock(body);
  return post("/registration-applications", body);
}

// Admin: every application, newest first, optionally one status only, and
// one page with `limit` and `offset`. Returns { applications }.
export async function getApplications(status, page = {}) {
  const params = { status, ...page };
  if (USE_MOCKS) return applicationsMock(params);
  return request(`/admin/registration-applications${queryOf(params)}`, {
    auth: true,
  });
}

// Admin approval is prepare, sign, approve. Prepare returns the
// prepare-role-change shape { address, role, action, transaction }; the
// approve returns { application }.
export async function prepareApproval(id) {
  if (USE_MOCKS) return prepareApprovalMock(id);
  return post(`/admin/registration-applications/${id}/prepare-approval`);
}

export async function approveApplication(id, txHash) {
  const result = USE_MOCKS
    ? await approveApplicationMock(id, { txHash })
    : await post(`/admin/registration-applications/${id}/approve`, {
        txHash,
      });
  forgetParticipant(result.application.address);
  return result;
}

// No transaction. Body: { reason }, 1 to 1000 characters.
export async function rejectApplication(id, reason) {
  if (USE_MOCKS) return rejectApplicationMock(id, { reason });
  return post(`/admin/registration-applications/${id}/reject`, { reason });
}
