import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { stubModule } from "../support/stubModule.js";

stubModule("chain/contracts.js", [], { provider: {} });
const { registry } = await import("../../src/metrics.js");
const { timeRpc } = await import("../../src/chain/timedProvider.js");
const { checkChainHealth } = await import("../../src/chain/health.js");
const { createReconcilerStatus } =
  await import("../../src/services/reconcilerStatus.js");
const { runHealthChecks } =
  await import("../../src/api/routes/health.routes.js");
const { healthResponseSchema } =
  await import("../../src/validation/response.schemas.js");

const valueOf = async (name, { __suffix = "", ...labels }) => {
  const metric = await registry.getSingleMetric(name).get();
  const match = metric.values.find(
    (entry) =>
      Object.entries(labels).every(
        ([key, value]) => entry.labels[key] === value,
      ) && (entry.metricName ?? name) === `${name}${__suffix}`,
  );
  return match?.value ?? 0;
};

const histogramCount = (method) =>
  valueOf("chain_rpc_duration_seconds", { method, __suffix: "_count" });

beforeEach(() => registry.resetMetrics());

test("each RPC method of a request is timed", async () => {
  let clock = 1000;
  const payload = [
    { id: 1, method: "eth_call" },
    { id: 2, method: "eth_getLogs" },
  ];
  const results = await timeRpc(
    payload,
    async () => {
      clock += 250;
      return [
        { id: 1, result: "0x" },
        { id: 2, result: [] },
      ];
    },
    () => clock,
  );
  assert.equal(results.length, 2);
  assert.equal(await histogramCount("eth_call"), 1);
  assert.equal(await histogramCount("eth_getLogs"), 1);
  assert.equal(
    await valueOf("chain_rpc_duration_seconds", {
      method: "eth_call",
      __suffix: "_sum",
    }),
    0.25,
  );
});

test("an RPC error answer counts as an error for its method", async () => {
  await timeRpc({ id: 7, method: "eth_call" }, async () => ({
    id: 7,
    error: { code: 3, message: "execution reverted" },
  }));
  assert.equal(
    await valueOf("chain_rpc_errors_total", { method: "eth_call" }),
    1,
  );
});

test("a failed request counts an error for every method and is rethrown", async () => {
  const payload = [
    { id: 1, method: "eth_blockNumber" },
    { id: 2, method: "eth_call" },
  ];
  await assert.rejects(
    timeRpc(payload, async () => {
      throw new Error("connection refused");
    }),
    /connection refused/,
  );
  for (const method of ["eth_blockNumber", "eth_call"]) {
    assert.equal(await valueOf("chain_rpc_errors_total", { method }), 1);
    assert.equal(await histogramCount(method), 0);
  }
});

test("the chain check reports the head, or the reason it is down", async () => {
  const up = await checkChainHealth({
    send: async (method, params) => {
      assert.deepEqual(
        [method, params],
        ["eth_getBlockByNumber", ["latest", false]],
      );
      return { number: "0x2a", timestamp: "0x6553f100" };
    },
  });
  assert.equal(up.ok, true);
  assert.equal(up.blockNumber, 42);
  assert.equal(up.blockTime, new Date(0x6553f100 * 1000).toISOString());
  assert.equal(typeof up.latencyMs, "number");

  const down = await checkChainHealth({
    send: async () => {
      throw new Error("connect ECONNREFUSED");
    },
  });
  assert.equal(down.ok, false);
  assert.equal(down.error, "connect ECONNREFUSED");

  const slow = await checkChainHealth(
    { send: () => new Promise(() => {}) },
    { timeoutMs: 5 },
  );
  assert.equal(slow.ok, false);
  assert.match(slow.error, /no answer after 5 ms/);
});

test("a disabled reconciler is healthy", () => {
  const status = createReconcilerStatus(() => 0);
  assert.deepEqual(status.health(), {
    ok: true,
    enabled: false,
    lastRunAt: null,
    lastSuccessAt: null,
    lastError: null,
  });
});

test("the reconciler is down after three intervals without a successful run", () => {
  let clock = 1_000_000;
  const status = createReconcilerStatus(() => clock);
  status.start(30_000);

  clock += 90_000;
  assert.equal(status.health().ok, true);
  clock += 1;
  assert.equal(status.health().ok, false);

  status.failed(new Error("db down"));
  assert.equal(status.health().ok, false);
  assert.equal(status.health().lastError, "db down");

  status.succeeded({ confirmed: 2, failed: 0, pending: 1 });
  const health = status.health();
  assert.equal(health.ok, true);
  assert.equal(health.lastError, null);
  assert.equal(health.lastSuccessAt, new Date(clock).toISOString());

  clock += 90_001;
  assert.equal(status.health().ok, false);
});

test("reconciler runs and drafts are counted", async () => {
  const status = createReconcilerStatus(() => 5_000);
  status.start(30_000);
  status.succeeded({ confirmed: 2, failed: 1, pending: 0 });
  status.failed(new Error("rpc down"));

  assert.equal(await valueOf("reconciler_runs_total", { result: "ok" }), 1);
  assert.equal(await valueOf("reconciler_runs_total", { result: "failed" }), 1);
  assert.equal(
    await valueOf("reconciler_drafts_total", { outcome: "confirmed" }),
    2,
  );
  assert.equal(
    await valueOf("reconciler_drafts_total", { outcome: "failed" }),
    1,
  );
  assert.equal(
    await valueOf("reconciler_last_success_timestamp_seconds", {}),
    5,
  );
});

test("health is 200 when every check is up and 503 when one is down", async () => {
  const up = await runHealthChecks({
    chain: async () => ({ ok: true, blockNumber: 1 }),
    reconciler: async () => ({ ok: true, enabled: false }),
  });
  assert.equal(up.status, 200);
  assert.equal(up.body.ok, true);
  assert.ok(healthResponseSchema.safeParse(up.body).success);

  const down = await runHealthChecks({
    chain: async () => ({ ok: false, error: "timeout" }),
    reconciler: async () => ({ ok: true, enabled: false }),
  });
  assert.equal(down.status, 503);
  assert.deepEqual(down.body, {
    ok: false,
    checks: {
      chain: { ok: false, error: "timeout" },
      reconciler: { ok: true, enabled: false },
    },
  });
  assert.ok(healthResponseSchema.safeParse(down.body).success);
});

test("the metrics text lists the chain and reconciler metrics", async () => {
  const text = await registry.metrics();
  for (const name of [
    "chain_rpc_duration_seconds",
    "chain_rpc_errors_total",
    "reconciler_runs_total",
    "reconciler_last_success_timestamp_seconds",
    "reconciler_drafts_total",
    "reconciler_freed_reservations_total",
  ]) {
    assert.match(text, new RegExp(`# TYPE ${name} `));
  }
});
