import { unprocessable } from "../errors.js";
import {
  PROFILE_OTHER_FIELDS,
  profileDetailsSchemas,
} from "../validation/participant.schemas.js";

const SHARED_FIELDS = [
  "contactPhone",
  "email",
  "address",
  "location",
  "latitude",
  "longitude",
  "availability",
  "licenseCertificate",
  "certificateFiles",
];

// Builds a participant's profile values and updates, validating role-specific details.
export function buildRoleProfile(address, role, profile, storedDetails) {
  const updates = { name: profile.name };
  for (const field of SHARED_FIELDS) {
    if (profile[field] !== undefined) updates[field] = profile[field];
  }

  if (profile.details !== undefined) {
    const result = profileDetailsSchemas[role].safeParse(profile.details);
    if (!result.success) {
      throw unprocessable(
        "INVALID_PROFILE_DETAILS",
        "invalid profile details",
        result.error.flatten(),
      );
    }
    const merged = { ...(storedDetails ?? {}), ...result.data };
    for (const [field, otherField] of Object.entries(PROFILE_OTHER_FIELDS)) {
      if (field in result.data && !(otherField in result.data)) {
        delete merged[otherField];
      }
    }
    updates.details = merged;
  }

  return {
    values: { walletAddress: address.toLowerCase(), ...updates },
    updates,
  };
}
