import * as attachmentRepository from "../db/repositories/attachment.repository.js";
import { badRequest, conflict, forbidden } from "../errors.js";

export async function requireStoredPdf(certificate, { uploadedBy } = {}) {
  const [file] = await attachmentRepository.findBySha256(certificate.sha256);
  if (!file) throw conflict("licence certificate file is not stored");
  if (file.contentType !== "application/pdf") {
    throw badRequest("licence certificate must be a PDF");
  }
  if (uploadedBy && String(file.uploadedBy).toLowerCase() !== uploadedBy) {
    throw forbidden("licence certificate was uploaded by another wallet");
  }
}
