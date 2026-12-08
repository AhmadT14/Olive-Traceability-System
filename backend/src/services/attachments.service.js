import { createHash } from "node:crypto";
import * as attachmentRepository from "../db/repositories/attachment.repository.js";
import { ATTACHMENT_TYPES } from "../db/schema.js";
import {
  AppError,
  badRequest,
  forbidden,
  internalError,
  notFound,
} from "../errors.js";
import { parseSha256 } from "../validation/parse.js";
import { readRoles } from "./participant.service.js";

export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;

const startsWith = (bytes, text, offset = 0) =>
  bytes.subarray(offset, offset + text.length).toString("latin1") === text;

const SIGNATURES = {
  "application/pdf": (bytes) => startsWith(bytes, "%PDF-"),
  "image/png": (bytes) => startsWith(bytes, "\x89PNG\r\n\x1a\n"),
  "image/jpeg": (bytes) => startsWith(bytes, "\xff\xd8\xff"),
  "image/webp": (bytes) =>
    startsWith(bytes, "RIFF") && startsWith(bytes, "WEBP", 8),
};

const unsupportedType = (code, message) => new AppError(415, message, { code });

function cleanFileName(raw) {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  let name;
  try {
    name = decodeURIComponent(raw);
  } catch {
    throw badRequest("INVALID_FILE_NAME", "X-File-Name must be URL-encoded");
  }
  const base = name.split("/").pop().split("\\").pop();
  const printable = [...base]
    .filter((char) => char.charCodeAt(0) >= 0x20 && char !== "\u007f")
    .filter((char) => char !== '"')
    .join("")
    .trim();
  return printable ? printable.slice(0, 255) : null;
}

export async function uploadAttachment(user, { contentType, body, fileName }) {
  const type = (contentType ?? "").split(";")[0].trim().toLowerCase();
  if (!ATTACHMENT_TYPES.includes(type)) {
    throw unsupportedType(
      "UNSUPPORTED_FILE_TYPE",
      "file type must be PDF, PNG, JPEG or WebP",
    );
  }
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw badRequest("MISSING_FILE", "the request body must be the file");
  }
  if (!SIGNATURES[type](body)) {
    throw unsupportedType(
      "FILE_TYPE_MISMATCH",
      "file content does not match its type",
    );
  }
  const name = cleanFileName(fileName);

  try {
    if (
      type !== "application/pdf" &&
      (await readRoles(user.address)).length === 0
    ) {
      throw forbidden(
        "ROLE_REQUIRED_FOR_UPLOAD",
        "a wallet without a role can only upload a PDF licence certificate",
      );
    }

    const sha256 = createHash("sha256").update(body).digest("hex");
    const inserted = await attachmentRepository.insertIfAbsent({
      sha256,
      contentType: type,
      sizeBytes: body.length,
      fileName: name,
      bytes: body,
      uploadedBy: user.address.toLowerCase(),
    });
    const [stored] = await attachmentRepository.findInfo(sha256);

    return {
      status: inserted.length > 0 ? 201 : 200,
      body: {
        sha256,
        contentType: stored.contentType,
        size: stored.sizeBytes,
        fileName: stored.fileName ?? null,
      },
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("file upload failed", err);
  }
}

export async function getAttachment(rawSha256) {
  const sha256 = parseSha256(rawSha256);

  try {
    const [file] = await attachmentRepository.findBySha256(sha256);
    if (!file) throw notFound("FILE_NOT_FOUND", "file not found");
    return file;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("file lookup failed", err);
  }
}
