// Badge tone of each check result from GET /batches/:id/verify.
export const CHECK_TONES = {
  verified: "success",
  hash_mismatch: "danger",
  metadata_mismatch: "danger",
  event_not_found_on_chain: "danger",
};
