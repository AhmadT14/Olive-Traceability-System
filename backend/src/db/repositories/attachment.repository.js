import { eq } from "drizzle-orm";
import { db } from "../db.js";
import { attachments } from "../schema.js";

export function insertIfAbsent(values, exec = db) {
  return exec
    .insert(attachments)
    .values(values)
    .onConflictDoNothing({ target: attachments.sha256 })
    .returning({ sha256: attachments.sha256 });
}

export function findInfo(sha256, exec = db) {
  return exec
    .select({
      sha256: attachments.sha256,
      contentType: attachments.contentType,
      sizeBytes: attachments.sizeBytes,
      fileName: attachments.fileName,
      uploadedBy: attachments.uploadedBy,
      createdAt: attachments.createdAt,
    })
    .from(attachments)
    .where(eq(attachments.sha256, sha256))
    .limit(1);
}

export function findBySha256(sha256, exec = db) {
  return exec
    .select()
    .from(attachments)
    .where(eq(attachments.sha256, sha256))
    .limit(1);
}
