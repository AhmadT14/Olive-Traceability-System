import { request } from "./client";
import { API_URL, USE_MOCKS } from "./config";
import { mockAttachmentUrl, uploadAttachmentMock } from "../mocks/attachments";

// API.md "File storage": PDF and images up to 5 MB, named by the SHA-256 of
// their bytes. A record lists them as attachments: [{ name, sha256 }].
export const ATTACHMENT_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
];
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const MAX_ATTACHMENTS = 10;

// Stores one file (a File from an <input type="file">). Returns { sha256,
// contentType, size, fileName }; the same bytes uploaded twice keep the
// first copy. The name goes URL-encoded, so Arabic names work.
export async function uploadAttachment(file) {
  if (USE_MOCKS) return uploadAttachmentMock(file);
  return request("/attachments", {
    method: "POST",
    auth: true,
    file: {
      body: file,
      type: file.type,
      headers: { "X-File-Name": encodeURIComponent(file.name) },
    },
  });
}

// Download link of a stored file, or null when the mock does not have it.
export function attachmentUrl(sha256) {
  if (USE_MOCKS) return mockAttachmentUrl(sha256);
  return `${API_URL}/attachments/${sha256}`;
}
