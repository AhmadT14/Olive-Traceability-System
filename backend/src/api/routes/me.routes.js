import { Router } from "express";
import { requireAuth } from "../../auth/middleware.js";
import {
  getMyProfile,
  listCreatedBatches,
  listMyBatches,
  listMyPendingSaves,
  listReceivedBatches,
  updateMyAvailability,
  updateMyProfile,
} from "../../services/me.service.js";
import {
  getCreatedStatistics,
  getJobStatistics,
  getReceivedStatistics,
} from "../../services/stats.service.js";
import {
  availabilityResponseSchema,
  createdBatchesResponseSchema,
  createdStatsResponseSchema,
  jobStatsResponseSchema,
  myBatchesResponseSchema,
  myProfileResponseSchema,
  pendingSavesResponseSchema,
  receivedBatchesResponseSchema,
  receivedStatsResponseSchema,
} from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const router = Router();

router.get(
  "/me/profile",
  requireAuth,
  handle(
    async (req) => ({ status: 200, body: await getMyProfile(req.user) }),
    myProfileResponseSchema,
  ),
);

router.patch(
  "/me/profile",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await updateMyProfile(req.user, req.body),
    }),
    myProfileResponseSchema,
  ),
);

router.patch(
  "/me/availability",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await updateMyAvailability(req.user, req.body),
    }),
    availabilityResponseSchema,
  ),
);

router.get(
  "/me/batches",
  requireAuth,
  handle(
    async (req) => ({ status: 200, body: await listMyBatches(req.user) }),
    myBatchesResponseSchema,
  ),
);

router.get(
  "/me/batches/created",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await listCreatedBatches(req.user, req.query),
    }),
    createdBatchesResponseSchema,
  ),
);

router.get(
  "/me/batches/received",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await listReceivedBatches(req.user, req.query),
    }),
    receivedBatchesResponseSchema,
  ),
);

router.get(
  "/me/pending",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await listMyPendingSaves(req.user, req.query),
    }),
    pendingSavesResponseSchema,
  ),
);

router.get(
  "/me/stats/created",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await getCreatedStatistics(req.user),
    }),
    createdStatsResponseSchema,
  ),
);

router.get(
  "/me/stats/received",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await getReceivedStatistics(req.user),
    }),
    receivedStatsResponseSchema,
  ),
);

router.get(
  "/me/stats/jobs",
  requireAuth,
  handle(
    async (req) => ({ status: 200, body: await getJobStatistics(req.user) }),
    jobStatsResponseSchema,
  ),
);

export default router;
