import * as attachmentRepository from "../db/repositories/attachment.repository.js";
import { badRequest, conflict, forbidden } from "../errors.js";

export async function requireStoredPdf(certificate, { uploadedBy } = {}) {
  const [file] = await attachmentRepository.findBySha256(certificate.sha256);
  if (!file)
    throw conflict(
      "LICENSE_NOT_STORED",
      "licence certificate file is not stored",
    );
  if (file.contentType !== "application/pdf") {
    throw badRequest("LICENSE_NOT_PDF", "licence certificate must be a PDF");
  }
  if (uploadedBy && String(file.uploadedBy).toLowerCase() !== uploadedBy) {
    throw forbidden(
      "LICENSE_NOT_OWNED",
      "licence certificate was uploaded by another wallet",
    );
  }
}
