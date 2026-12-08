import { Router } from "express";
import { provider } from "../../chain/contracts.js";
import { checkChainHealth } from "../../chain/health.js";
import { withTimeout } from "../../chain/startup.js";
import { checkDatabaseHealth } from "../../db/health.js";
import { registry } from "../../metrics.js";
import { redisClient } from "../../redis.js";
import { reconcilerStatus } from "../../services/reconcilerStatus.js";
import { healthResponseSchema } from "../../validation/response.schemas.js";
import { handle } from "../response.js";

const HEALTH_CHECKS = {
  chain: () => checkChainHealth(provider),
  database: () => checkDatabaseHealth(),
  reconciler: async () => reconcilerStatus.health(),
};

// Returns the health checks to run, adding Redis when it is configured.
const activeChecks = () => {
  const client = redisClient();
  return client
    ? { ...HEALTH_CHECKS, redis: () => checkRedisHealth(client) }
    : HEALTH_CHECKS;
};

// Pings Redis and reports whether it answered and how fast.
export async function checkRedisHealth(
  client,
  { timeoutMs = 2_000, now = () => performance.now() } = {},
) {
  const started = now();
  try {
    await withTimeout(client.ping(), timeoutMs);
    return { ok: true, latencyMs: Math.round(now() - started) };
  } catch (err) {
    return {
      ok: false,
      error: err.message,
      latencyMs: Math.round(now() - started),
    };
  }
}

// Runs every health check and returns 200 if all pass, else 503.
export async function runHealthChecks(checks = activeChecks()) {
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
