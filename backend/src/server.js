import { config } from "./config.js";
import { createApp } from "./app.js";
import { provider } from "./chain/contracts.js";
import { checkChain } from "./chain/startup.js";
import { startReconciler } from "./services/reconcile.service.js";
import { closeRedis, connectRedis } from "./redis.js";
import { closeDb } from "./db/db.js";
import { shutdownOnSignals } from "./shutdown.js";
import { useRedisNonces } from "./auth/nonces.js";
import { useRedisRevocations } from "./auth/revocations.js";
import { useRedisAnswerCache } from "./chain/answerCache.js";

const SHUTDOWN_TIMEOUT_MS = 8_000;

let redis = null;
if (config.REDIS_URL) {
  try {
    redis = await connectRedis(config.REDIS_URL);
  } catch (err) {
    console.error(
      `Backend not started: cannot reach Redis at REDIS_URL (${err.message})`,
    );
    process.exit(1);
  }
  useRedisNonces(redis);
  useRedisRevocations(redis);
  useRedisAnswerCache(redis);
}

const app = createApp({ redis });

const chainProblems = await checkChain(provider, {
  chainId: config.CHAIN_ID,
  contracts: {
    REGISTRY_ADDRESS: config.REGISTRY_ADDRESS,
    BATCH_CUSTODY_ADDRESS: config.BATCH_CUSTODY_ADDRESS,
  },
});
if (chainProblems.length > 0) {
  console.error(`Backend not started: ${chainProblems.join("; ")}`);
  process.exit(1);
}

const server = app.listen(config.PORT, () => {
  console.log(`Server is running on port ${config.PORT}`);
});

let stopReconciler = async () => {};
if (config.RECONCILE_INTERVAL_MS > 0) {
  stopReconciler = startReconciler({
    intervalMs: config.RECONCILE_INTERVAL_MS,
    maxAgeMs: config.PENDING_SAVE_MAX_AGE_HOURS * 60 * 60 * 1000,
  });
}

shutdownOnSignals({
  timeoutMs: SHUTDOWN_TIMEOUT_MS,
  steps: [
    { name: "reconciler", run: () => stopReconciler() },
    {
      name: "http server",
      run: () =>
        new Promise((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve())),
        ),
    },
    { name: "postgres", run: () => closeDb() },
    { name: "redis", run: () => closeRedis() },
    { name: "rpc provider", run: () => provider.destroy() },
  ],
});
