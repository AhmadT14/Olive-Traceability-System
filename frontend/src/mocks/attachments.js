import { ApiError } from "../api/client";

// Files uploaded in mock mode, by SHA-256. Kept in memory only (files are too
// big for localStorage), so they are gone after a reload: a record then shows
// its files as missing, like a backend that lost them.
const files = new Map();
const TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

async function sha256Of(blob) {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Shape of POST /attachments.
export async function uploadAttachmentMock(file) {
  if (!file.size) throw new ApiError(400, "empty body");
  if (file.size > 5 * 1024 * 1024) throw new ApiError(413, "file too large");
  if (!TYPES.includes(file.type)) {
    throw new ApiError(415, "unsupported file type");
  }
  const sha256 = await sha256Of(file);
  if (!files.has(sha256)) files.set(sha256, file);
  const stored = files.get(sha256);
  return {
    sha256,
    contentType: stored.type,
    size: stored.size,
    fileName: stored.name,
  };
}

export function mockAttachmentUrl(sha256) {
  const file = files.get(String(sha256).toLowerCase());
  return file ? URL.createObjectURL(file) : null;
}

// For the mock /verify: "verified" when stored, "missing" when not.
export function mockAttachmentStatus(sha256) {
  return files.has(String(sha256).toLowerCase()) ? "verified" : "missing";
}
