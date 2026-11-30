import { Router } from "express";
import {
  verifyBatch,
  verifyBatches,
} from "../../services/verification.service.js";
import {
  verificationResponseSchema,
  verifyBatchesResponseSchema,
} from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const router = Router();

router.post(
  "/batches/verify",
  handle(
    async (req) => ({ status: 200, body: await verifyBatches(req.body) }),
    verifyBatchesResponseSchema,
  ),
);

router.get(
  "/batches/:id/verify",
  handle(
    async (req) => ({
      status: 200,
      body: await verifyBatch(req.params.id),
    }),
    verificationResponseSchema,
  ),
);

export default router;
