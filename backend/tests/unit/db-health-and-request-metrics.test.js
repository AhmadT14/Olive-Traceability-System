import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { stubModule } from "../support/stubModule.js";

stubModule("db/db.js", [], { db: {} });
const { checkDatabaseHealth } = await import("../../src/db/health.js");
const { recordRequestMetrics } =
  await import("../../src/api/requestMetrics.js");
const { registry } = await import("../../src/metrics.js");

const clock = (...times) => {
  const queue = [...times];
  return () => queue.shift();
};

beforeEach(() => registry.resetMetrics());

test("the database check reports ok with its latency", async () => {
  const asked = [];
  const exec = { execute: async (query) => asked.push(query) };
  assert.deepEqual(
    await checkDatabaseHealth(exec, { now: clock(100, 112.4) }),
    { ok: true, latencyMs: 12 },
  );
  assert.equal(asked.length, 1);
});

test("the database check reports a failure without throwing", async () => {
  const exec = {
    execute: async () => {
      throw new Error("connection refused");
    },
  };
  assert.deepEqual(await checkDatabaseHealth(exec, { now: clock(0, 3) }), {
    ok: false,
    error: "connection refused",
    latencyMs: 3,
  });
});

test("the database check gives up after its timeout", async () => {
  const exec = { execute: () => new Promise(() => {}) };
  const result = await checkDatabaseHealth(exec, { timeoutMs: 20 });
  assert.equal(result.ok, false);
  assert.match(result.error, /no answer after 20 ms/);
});

const finish = (req, statusCode) => {
  const res = new EventEmitter();
  res.statusCode = statusCode;
  let called = false;
  recordRequestMetrics(req, res, () => {
    called = true;
  });
  res.emit("finish");
  return called;
};

const countOf = async (labels) => {
  const metric = await registry.getSingleMetric("http_requests_total").get();
  return (
    metric.values.find((entry) =>
      Object.entries(labels).every(
        ([key, value]) => entry.labels[key] === value,
      ),
    )?.value ?? 0
  );
};

test("requests are counted by route pattern, not by URL", async () => {
  const route = { path: "/transporter-jobs/:id/reserve" };
  assert.ok(finish({ method: "POST", baseUrl: "", route }, 200));
  finish({ method: "POST", baseUrl: "", route }, 200);
  finish({ method: "POST", baseUrl: "", route }, 409);
  finish({ method: "GET", baseUrl: "" }, 404);

  assert.equal(
    await countOf({
      method: "POST",
      route: "/transporter-jobs/:id/reserve",
      status: "200",
    }),
    2,
  );
  assert.equal(
    await countOf({ route: "/transporter-jobs/:id/reserve", status: "409" }),
    1,
  );
  assert.equal(await countOf({ route: "unmatched", status: "404" }), 1);
  const text = await registry.metrics();
  assert.match(text, /http_request_duration_seconds_count\{[^}]*status="409"/);
});
