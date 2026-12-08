import { createHash } from "node:crypto";
import * as attachmentRepository from "../db/repositories/attachment.repository.js";
import { conflict, forbidden } from "../errors.js";

const SHA256 = /^[0-9a-f]{64}$/;

// Requires every attachment of a record to be stored and uploaded by the caller.
export async function requireOwnStoredAttachments(record, caller) {
  const wallet = caller.toLowerCase();
  for (const { sha256 } of record.attachments ?? []) {
    const [stored] = await attachmentRepository.findInfo(sha256);
    if (!stored)
      throw conflict(
        "ATTACHMENT_NOT_STORED",
        `attachment file is not stored: ${sha256}`,
      );
    if (String(stored.uploadedBy).toLowerCase() !== wallet) {
      throw forbidden(
        "ATTACHMENT_NOT_OWNED",
        `attachment was uploaded by another wallet: ${sha256}`,
      );
    }
  }
}

// Rehashes a stored file and reports it as verified, mismatch or missing.
async function checkFile(sha256) {
  if (!SHA256.test(sha256)) return "missing";
  const [file] = await attachmentRepository.findBySha256(sha256);
  if (!file) return "missing";
  const actual = createHash("sha256").update(file.bytes).digest("hex");
  return actual === sha256 ? "verified" : "mismatch";
}

// Creates a checker that reports each attachment's status, checking each file once.
export function createAttachmentChecker() {
  const results = new Map();

  // Returns the name, hash and status of each attachment of a record.
  return async function checkAttachments(record) {
    const list = Array.isArray(record?.attachments) ? record.attachments : [];
    const checked = [];
    for (const item of list) {
      const sha256 = String(item?.sha256 ?? "").toLowerCase();
      if (!results.has(sha256)) results.set(sha256, await checkFile(sha256));
      checked.push({
        name: String(item?.name ?? ""),
        sha256,
        status: results.get(sha256),
      });
    }
    return checked;
  };
}
