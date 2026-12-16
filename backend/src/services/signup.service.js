import { hasAdminRole, hasRole } from "../chain/reader.js";
import {
  AppError,
  badRequest,
  conflict,
  forbidden,
  internalError,
  isUniqueViolation,
  notFound,
} from "../errors.js";
import * as applicationRepository from "../db/repositories/registrationApplication.repository.js";
import { jobIdParamSchema } from "../validation/request.schemas.js";
import { parseBody } from "../validation/parse.js";
import {
  approveApplicationSchema,
  rejectApplicationSchema,
  submitApplicationSchema,
} from "../validation/signup.schemas.js";
import { confirmRoleChange, prepareRoleChange } from "./admin.service.js";
import {
  requireStoredCertificateFiles,
  requireStoredPdf,
} from "./licenseCertificate.js";
import { buildRoleProfile } from "./roleProfile.js";
import { splitProfile, toApplicationView } from "./applicationView.js";

// Parses an application ID or throws a 400.
function parseApplicationId(raw) {
  const parsed = jobIdParamSchema.safeParse(raw);
  if (!parsed.success)
    throw badRequest("INVALID_APPLICATION_ID", "invalid application id");
  return parsed.data;
}

// Requires the caller to be a registry admin.
async function requireAdmin(user) {
  if (!(await hasAdminRole(user.address))) {
    throw forbidden("NOT_ADMIN", "caller is not a registry admin");
  }
}

// Loads an application and requires it to be pending.
async function findPendingApplication(id) {
  const [row] = await applicationRepository.findById(id);
  if (!row) throw notFound("APPLICATION_NOT_FOUND", "application not found");
  if (row.status !== "pending") {
    throw conflict(
      "APPLICATION_ALREADY_REVIEWED",
      `application is already ${row.status}`,
    );
  }
  return row;
}

// Marks a pending application as reviewed, or explains why it cannot.
async function resolveApplication(id, review) {
  const [row] = await applicationRepository.resolve(id, review);
  if (row) return { application: toApplicationView(row) };
  await findPendingApplication(id);
  throw conflict("APPLICATION_STATE_CHANGED", "application state changed");
}

// Runs signup work and maps unexpected errors to a 500.
function withErrors(message, work) {
  return work().catch((err) => {
    if (err instanceof AppError) throw err;
    throw internalError(message, err);
  });
}

// Saves a wallet's application for a role it does not hold yet.
export async function submitApplication(user, body) {
  const { role, profile, licenseCertificate, certificateFiles } = parseBody(
    submitApplicationSchema,
    body,
  );
  const wallet = user.address.toLowerCase();
  const { updates } = buildRoleProfile(wallet, role, profile);

  return withErrors("application save failed", async () => {
    if (await hasRole(role, user.address)) {
      throw conflict("ALREADY_HAS_ROLE", "wallet already has this role");
    }
    await requireStoredPdf(licenseCertificate, { uploadedBy: wallet });
    await requireStoredCertificateFiles(certificateFiles, {
      uploadedBy: wallet,
    });
    try {
      const [row] = await applicationRepository.insert({
        walletAddress: wallet,
        role,
        profile: {
          ...updates,
          licenseCertificate,
          certificateFiles: certificateFiles ?? [],
        },
      });
      return { application: toApplicationView(row) };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw conflict(
          "APPLICATION_ALREADY_PENDING",
          "an application is already pending for this wallet",
        );
      }
      throw err;
    }
  });
}

// Lets an admin prepare the register transaction for a pending application.
export async function prepareApproval(user, rawId) {
  const id = parseApplicationId(rawId);

  return withErrors("application lookup failed", async () => {
    await requireAdmin(user);
    const application = await findPendingApplication(id);
    const { licenseCertificate } = splitProfile(application.profile);
    return prepareRoleChange(user, {
      address: application.walletAddress,
      role: application.role,
      action: "register",
      ...(licenseCertificate && { licenseCertificate }),
    });
  });
}

// Verifies the mined register transaction, saves the profile and approves the application.
export async function approveApplication(user, rawId, body) {
  const id = parseApplicationId(rawId);
  const { txHash } = parseBody(approveApplicationSchema, body);

  return withErrors("application approval failed", async () => {
    await requireAdmin(user);
    const application = await findPendingApplication(id);
    const { profile, licenseCertificate, certificateFiles } = splitProfile(
      application.profile,
    );
    await confirmRoleChange(user, {
      address: application.walletAddress,
      role: application.role,
      action: "register",
      txHash,
      profile: {
        ...profile,
        ...(licenseCertificate && { licenseCertificate }),
        ...(certificateFiles.length > 0 && { certificateFiles }),
      },
    });
    return resolveApplication(id, {
      status: "approved",
      reviewedBy: user.address.toLowerCase(),
    });
  });
}

// Lets an admin reject a pending application with a reason.
export async function rejectApplication(user, rawId, body) {
  const id = parseApplicationId(rawId);
  const { reason } = parseBody(rejectApplicationSchema, body);

  return withErrors("application rejection failed", async () => {
    await requireAdmin(user);
    await findPendingApplication(id);
    return resolveApplication(id, {
      status: "rejected",
      reviewedBy: user.address.toLowerCase(),
      rejectionReason: reason,
    });
  });
}
