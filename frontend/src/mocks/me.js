import { ApiError } from "../api/client";
import {
  detailFields,
  detailKeys,
  validateDetails,
} from "../forms/profileFields";
import { checkMockCertificate, checkMockCertificateFiles } from "./attachments";
import { mockCaller } from "./auth";
import { mockRoles, saveMockProfile, storedProfile } from "./participants";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

function requireProfile(address) {
  const profile = storedProfile(address);
  if (!profile) {
    throw new ApiError(
      404,
      "no profile on file for this wallet; ask the admin",
    );
  }
  return profile;
}

function invalid(message, fieldErrors) {
  throw new ApiError(422, message, { formErrors: [], fieldErrors });
}

// Shape of GET /me/profile and PATCH /me/profile. Seeded participants have no
// contact fields.
function profileView(address) {
  const profile = requireProfile(address);
  return {
    address,
    roles: mockRoles(address),
    profile: {
      name: profile.name,
      contactPhone: profile.contactPhone ?? null,
      email: profile.email ?? null,
      address: profile.address ?? null,
      location: profile.location ?? null,
      latitude: profile.latitude ?? null,
      longitude: profile.longitude ?? null,
      availability: profile.availability ?? null,
      details: profile.details ?? {},
      licenseCertificate: profile.licenseCertificate ?? null,
      certificateFiles: profile.certificateFiles ?? [],
    },
  };
}

export async function myProfileMock() {
  return profileView(mockCaller());
}

// PATCH /me/profile: sent fields replace the stored ones and must not be
// blank; details are merged key by key, and after the merge every key of
// every held role must be filled, like the backend.
export async function updateMyProfileMock(body) {
  await wait();
  const address = mockCaller();
  const stored = requireProfile(address);
  const { details, ...fields } = body;
  if (!Object.keys(body).length) {
    invalid("invalid payload", {});
  }
  if ("availability" in fields) {
    invalid("invalid payload", { availability: ["Unrecognized key"] });
  }
  const blank = Object.keys(fields).filter(
    (k) => k !== "certificateFiles" && !String(fields[k]).trim(),
  );
  if (blank.length) {
    invalid(
      "invalid payload",
      Object.fromEntries(blank.map((k) => [k, ["must not be empty"]])),
    );
  }
  if ("email" in fields && !EMAIL.test(fields.email)) {
    invalid("invalid payload", { email: ["Invalid email"] });
  }
  if ("licenseCertificate" in fields) {
    checkMockCertificate(fields.licenseCertificate);
  }
  if ("certificateFiles" in fields) {
    checkMockCertificateFiles(fields.certificateFiles);
  }

  const updates = { ...fields };
  if (details !== undefined) {
    const roles = mockRoles(address);
    if (!roles.length) throw new ApiError(403, "wallet has no registered role");
    const keys = detailKeys(roles);
    const merged = { ...stored.details, ...details };
    updates.details = Object.fromEntries(
      Object.entries(merged).filter(([key]) => keys.includes(key)),
    );
    const errors = validateDetails(updates.details, detailFields(roles));
    if (Object.keys(errors).length) {
      invalid(
        "invalid payload",
        Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])),
      );
    }
  }
  saveMockProfile(address, updates);
  return profileView(address);
}

// PATCH /me/availability.
export async function updateMyAvailabilityMock(body) {
  await wait();
  const address = mockCaller();
  requireProfile(address);
  const { availability } = body;
  if (availability !== "available" && availability !== "unavailable") {
    invalid("invalid payload", { availability: ["Invalid enum value"] });
  }
  saveMockProfile(address, { availability });
  return { address, availability };
}
