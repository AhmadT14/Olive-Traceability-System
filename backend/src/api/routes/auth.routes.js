import { Router } from "express";
import { requireAuth } from "../../auth/middleware.js";
import { unauthorized } from "../../errors.js";
import {
  createLoginNonce,
  getSession,
  login,
  logout,
  refreshSession,
} from "../../services/auth.service.js";
import {
  loginResponseSchema,
  nonceResponseSchema,
  sessionSchema,
} from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const router = Router();

router.post(
  "/auth/login",
  handle(
    async (req) => ({
      status: 200,
      body: await login(req.body),
    }),
    loginResponseSchema,
  ),
);

router.post(
  "/auth/nonce",
  handle(
    async (req) => ({
      status: 200,
      body: await createLoginNonce(req.body),
    }),
    nonceResponseSchema,
  ),
);

router.post(
  "/auth/refresh",
  requireAuth,
  handle(
    async (req) => ({ status: 200, body: await refreshSession(req.user) }),
    loginResponseSchema,
  ),
);

router.post(
  "/auth/logout",
  requireAuth,
  handle(async (req, res) => {
    await logout(req.user);
    res.status(204).end();
  }),
);

router.get(
  "/auth/me",
  requireAuth,
  handle(async (req) => {
    if (!req.user) throw unauthorized("MISSING_TOKEN", "missing token");
    return { status: 200, body: await getSession(req.user) };
  }, sessionSchema),
);

export default router;
