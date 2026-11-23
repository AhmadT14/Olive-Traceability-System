import { Router } from "express";
import { provider } from "../../chain/contracts.js";
import { checkChainHealth } from "../../chain/health.js";
import { registry } from "../../metrics.js";
import { reconcilerStatus } from "../../services/reconcilerStatus.js";
import { healthResponseSchema } from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const HEALTH_CHECKS = {
  chain: () => checkChainHealth(provider),
  reconciler: async () => reconcilerStatus.health(),
};

export async function runHealthChecks(checks = HEALTH_CHECKS) {
  const entries = await Promise.all(
    Object.entries(checks).map(async ([name, check]) => [name, await check()]),
  );
  const results = Object.fromEntries(entries);
  const ok = Object.values(results).every((result) => result.ok);
  return { status: ok ? 200 : 503, body: { ok, checks: results } };
}

const router = Router();

router.get(
  "/health",
  handle(() => runHealthChecks(), healthResponseSchema),
);

router.get("/metrics", async (req, res, next) => {
  try {
    res.set("Content-Type", registry.contentType);
    res.send(await registry.metrics());
  } catch (err) {
    next(err);
  }
});

export default router;
