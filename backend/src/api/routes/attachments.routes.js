import express, { Router } from "express";
import { requireAuth } from "../../auth/middleware.js";
import {
  ATTACHMENT_MAX_BYTES,
  getAttachment,
  uploadAttachment,
} from "../../services/attachments.service.js";
import { attachmentResponseSchema } from "../../validation/response.schemas.js";
import { sendError } from "../errorHandler.js";
import { handle } from "../response.js";

const router = Router();

const asciiName = (name) => name.replace(/[^\x20-\x7e]/g, "_");

router.post(
  "/attachments",
  requireAuth,
  express.raw({ type: () => true, limit: ATTACHMENT_MAX_BYTES }),
  handle(
    (req) =>
      uploadAttachment(req.user, {
        contentType: req.get("content-type"),
        body: req.body,
        fileName: req.get("x-file-name"),
      }),
    attachmentResponseSchema,
  ),
);

router.get("/attachments/:sha256", async (req, res) => {
  try {
    const file = await getAttachment(req.params.sha256);
    const name = file.fileName ?? file.sha256;
    res.set({
      "Content-Type": file.contentType,
      "Content-Length": String(file.sizeBytes),
      "Content-Disposition": `inline; filename="${asciiName(name)}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    res.send(file.bytes);
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
