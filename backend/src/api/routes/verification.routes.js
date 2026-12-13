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
import { hasParticipantSession } from "../../auth/middleware.js";

const cachedFor = async (req) => ({
  cached: !(await hasParticipantSession(req)),
});

const router = Router();

router.post(
  "/batches/verify",
  handle(
    async (req) => ({
      status: 200,
      body: await verifyBatches(req.body, await cachedFor(req)),
    }),
    verifyBatchesResponseSchema,
  ),
);

router.get(
  "/batches/:id/verify",
  handle(
    async (req) => ({
      status: 200,
      body: await verifyBatch(req.params.id, await cachedFor(req)),
    }),
    verificationResponseSchema,
  ),
);

export default router;
