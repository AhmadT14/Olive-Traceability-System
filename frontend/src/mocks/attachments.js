import { ApiError } from "../api/client";
import { mockCaller } from "./auth";
import { mockRoles } from "./participants";

// Files uploaded in mock mode, by SHA-256. Kept in memory only (files are too
// big for localStorage), so they are gone after a reload: a record then shows
// its files as missing, like a backend that lost them.
const files = new Map();
const uploaders = new Map(); // sha256 -> wallet of the first upload
const TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

async function sha256Of(blob) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await blob.arrayBuffer(),
  );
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
  const caller = mockCaller();
  if (file.type !== "application/pdf" && mockRoles(caller).length === 0) {
    throw new ApiError(
      403,
      "a wallet without a role can only upload a PDF licence certificate",
    );
  }
  const sha256 = await sha256Of(file);
  if (!files.has(sha256)) {
    files.set(sha256, file);
    uploaders.set(sha256, caller);
  }
  const stored = files.get(sha256);
  return {
    sha256,
    contentType: stored.type,
    size: stored.size,
    fileName: stored.name,
  };
}

// The backend's checks of a `licenseCertificate` the caller sends.
export function checkMockCertificate(certificate) {
  if (!certificate || !certificate.name || !certificate.sha256) {
    throw new ApiError(422, "invalid payload", {
      formErrors: [],
      fieldErrors: { licenseCertificate: ["Required"] },
    });
  }
  const file = files.get(certificate.sha256);
  if (!file) throw new ApiError(409, "licence certificate file is not stored");
  if (file.type !== "application/pdf") {
    throw new ApiError(400, "licence certificate must be a PDF");
  }
  if (uploaders.get(certificate.sha256) !== mockCaller()) {
    throw new ApiError(
      403,
      "licence certificate was uploaded by another wallet",
    );
  }
}

// The backend's checks of `certificateFiles`: up to 10 distinct
// { name, sha256 } of PDFs the caller uploaded.
export function checkMockCertificateFiles(list) {
  const bad = (message) => {
    throw new ApiError(422, "invalid payload", {
      formErrors: [],
      fieldErrors: { certificateFiles: [message] },
    });
  };
  if (!Array.isArray(list)) bad("Expected array");
  if (list.length > 10) bad("At most 10 files");
  if (new Set(list.map((f) => f && f.sha256)).size !== list.length)
    bad("A file is listed twice");
  for (const f of list) {
    if (!f || !f.name || !f.sha256) bad("Required");
    const file = files.get(f.sha256);
    if (!file)
      throw new ApiError(
        409,
        `certificate file ${f.name} is not stored`,
        undefined,
        "CERTIFICATE_FILE_NOT_STORED",
      );
    if (file.type !== "application/pdf")
      throw new ApiError(
        400,
        `certificate file ${f.name} must be a PDF`,
        undefined,
        "CERTIFICATE_FILE_NOT_PDF",
      );
    if (uploaders.get(f.sha256) !== mockCaller())
      throw new ApiError(
        403,
        `certificate file ${f.name} was uploaded by another wallet`,
        undefined,
        "CERTIFICATE_FILE_NOT_OWNED",
      );
  }
}

export function mockAttachmentUrl(sha256) {
  const file = files.get(String(sha256).toLowerCase());
  return file ? URL.createObjectURL(file) : null;
}

// For the mock /verify: "verified" when stored, "missing" when not.
export function mockAttachmentStatus(sha256) {
  return files.has(String(sha256).toLowerCase()) ? "verified" : "missing";
}
