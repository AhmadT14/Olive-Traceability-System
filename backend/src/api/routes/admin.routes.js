import { Router } from "express";
import { requireAuth } from "../../auth/middleware.js";
import {
  confirmRoleChange,
  listParticipants,
  listRoleChanges,
  prepareRoleChange,
} from "../../services/admin.service.js";
import {
  listAdmins,
  prepareAdminChange,
} from "../../services/admins.service.js";
import { listParticipantEvents } from "../../services/participantEvents.service.js";
import { signOutWallet } from "../../services/auth.service.js";
import {
  countBatchesPerStage,
  getDelayStatistics,
  getParticipantStatistics,
  listDelays,
} from "../../services/stats.service.js";
import {
  adminChangePreparedResponseSchema,
  adminParticipantsResponseSchema,
  adminsResponseSchema,
  batchStageStatsResponseSchema,
  participantStatsResponseSchema,
  delayStatsResponseSchema,
  delaysResponseSchema,
  participantEventsResponseSchema,
  roleChangeConfirmedResponseSchema,
  roleChangesResponseSchema,
  roleChangePreparedResponseSchema,
} from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const router = Router();

router.get(
  "/admin/admins",
  requireAuth,
  handle(
    async (req) => ({ status: 200, body: await listAdmins(req.user) }),
    adminsResponseSchema,
  ),
);

router.post(
  "/admin/admins/prepare-change",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await prepareAdminChange(req.user, req.body),
    }),
    adminChangePreparedResponseSchema,
  ),
);

router.get(
  "/admin/participants",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await listParticipants(req.user, req.query),
    }),
    adminParticipantsResponseSchema,
  ),
);

router.get(
  "/admin/participants/:address/events",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await listParticipantEvents(
        req.user,
        req.params.address,
        req.query,
      ),
    }),
    participantEventsResponseSchema,
  ),
);

router.get(
  "/admin/role-changes",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await listRoleChanges(req.user, req.query),
    }),
    roleChangesResponseSchema,
  ),
);

router.get(
  "/admin/stats/batches",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await countBatchesPerStage(req.user),
    }),
    batchStageStatsResponseSchema,
  ),
);

router.get(
  "/admin/stats/participants",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await getParticipantStatistics(req.user),
    }),
    participantStatsResponseSchema,
  ),
);

router.post(
  "/admin/participants/prepare-role-change",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await prepareRoleChange(req.user, req.body),
    }),
    roleChangePreparedResponseSchema,
  ),
);

router.post(
  "/admin/participants/confirm-role-change",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await confirmRoleChange(req.user, req.body),
    }),
    roleChangeConfirmedResponseSchema,
  ),
);

router.post(
  "/admin/participants/:address/sign-out",
  requireAuth,
  handle(async (req, res) => {
    await signOutWallet(req.user, req.params.address);
    res.status(204).end();
  }),
);

router.get(
  "/admin/stats/delays",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await getDelayStatistics(req.user),
    }),
    delayStatsResponseSchema,
  ),
);

router.get(
  "/admin/delays",
  requireAuth,
  handle(
    async (req) => ({
      status: 200,
      body: await listDelays(req.user, req.query),
    }),
    delaysResponseSchema,
  ),
);

export default router;
