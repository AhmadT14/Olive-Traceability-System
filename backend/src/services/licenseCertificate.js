import * as attachmentRepository from "../db/repositories/attachment.repository.js";
import { badRequest, conflict, forbidden } from "../errors.js";

async function checkPdf(file, uploadedBy) {
  const [stored] = await attachmentRepository.findBySha256(file.sha256);
  if (!stored) return "missing";
  if (stored.contentType !== "application/pdf") return "notPdf";
  if (uploadedBy && String(stored.uploadedBy).toLowerCase() !== uploadedBy) {
    return "notOwned";
  }
  return "ok";
}

export async function requireStoredPdf(certificate, { uploadedBy } = {}) {
  const state = await checkPdf(certificate, uploadedBy);
  if (state === "missing")
    throw conflict(
      "LICENSE_NOT_STORED",
      "licence certificate file is not stored",
    );
  if (state === "notPdf") {
    throw badRequest("LICENSE_NOT_PDF", "licence certificate must be a PDF");
  }
  if (state === "notOwned") {
    throw forbidden(
      "LICENSE_NOT_OWNED",
      "licence certificate was uploaded by another wallet",
    );
  }
}

export async function requireStoredCertificateFiles(
  files = [],
  { uploadedBy } = {},
) {
  for (const file of files) {
    const state = await checkPdf(file, uploadedBy);
    if (state === "missing") {
      throw conflict(
        "CERTIFICATE_FILE_NOT_STORED",
        `certificate file ${file.name} is not stored`,
      );
    }
    if (state === "notPdf") {
      throw badRequest(
        "CERTIFICATE_FILE_NOT_PDF",
        `certificate file ${file.name} must be a PDF`,
      );
    }
    if (state === "notOwned") {
      throw forbidden(
        "CERTIFICATE_FILE_NOT_OWNED",
        `certificate file ${file.name} was uploaded by another wallet`,
      );
    }
  }
}
