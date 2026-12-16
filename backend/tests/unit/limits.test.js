import { afterEach, beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import express from "express";
import {
  apiRateLimit,
  LOOKUP_ROUTES,
  lookupCaptcha,
} from "../../src/api/limits.js";

const roundTrip = () => new Promise((done) => setTimeout(done, 5));

function fakeRedis() {
  const values = new Map();
  const sets = new Map();
  return {
    values,
    sets,
    async exists(key) {
      await roundTrip();
      return values.has(key) || sets.has(key) ? 1 : 0;
    },
    async set(key, value) {
      await roundTrip();
      values.set(key, value);
    },
    async del(key) {
      await roundTrip();
      values.delete(key);
    },
    async eval(script, { keys: [key], arguments: [limit, , ...ids] }) {
      await roundTrip();
      const set = sets.get(key) ?? new Set();
      const fresh = ids.filter((id) => !set.has(id));
      if (fresh.length === 0) return 0;
      if (set.size + fresh.length > Number(limit)) return 1;
      fresh.forEach((id) => set.add(id));
      sets.set(key, set);
      return 0;
    },
    async sAdd(key, members) {
      const set = sets.get(key) ?? new Set();
      members.forEach((member) => set.add(member));
      sets.set(key, set);
    },
    async expire() {},
  };
}

let server;
let base;
let reached;

async function serve(configure) {
  const app = express();
  app.use(express.json());
  configure(app);
  reached = 0;
  const done = (req, res) => {
    reached += 1;
    res.json({ ok: true });
  };
  for (const [method, path] of LOOKUP_ROUTES) app[method](path, done);
  app.get("/health", done);
  app.get("/other", done);
  server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  base = `http://127.0.0.1:${server.address().port}`;
}

beforeEach(() => {
  server = null;
});

afterEach(async () => {
  if (server) await new Promise((done) => server.close(done));
});

const get = (path, headers = {}) => fetch(`${base}${path}`, { headers });
const verifyMany = (batchIds, headers = {}) =>
  fetch(`${base}/batches/verify`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ batchIds }),
  });

const withCaptcha = async (options = {}) => {
  const client = fakeRedis();
  const tokens = [];
  const verify = async ({ token }) => {
    tokens.push(token);
    if (token === "broken") throw new Error("network down");
    return token === "good";
  };
  await serve((app) => {
    const captcha = lookupCaptcha({
      client,
      secret: "secret",
      verify,
      ...options,
    });
    for (const [method, path] of LOOKUP_ROUTES) app[method](path, captcha);
  });
  return { client, tokens };
};

test("three batches a minute need no CAPTCHA, and one batch counts once", async () => {
  await withCaptcha();
  for (const id of ["NAB-2026-AAAA", "NAB-2026-BBBB", "nab-2026-cccc"]) {
    for (const route of ["chain", "history", "verify"]) {
      assert.equal((await get(`/batches/${id}/${route}`)).status, 200);
    }
  }
  assert.equal((await get("/batches/NAB-2026-CCCC/history")).status, 200);
  assert.equal(
    (
      await get(
        "/participants/0x1111111111111111111111111111111111111111/profile",
      )
    ).status,
    200,
  );
  assert.equal(reached, 11);
});

test("parallel lookups of the third batch need no CAPTCHA", async () => {
  await withCaptcha();
  for (const id of ["NAB-2026-AAAA", "NAB-2026-BBBB"]) {
    await get(`/batches/${id}/chain`);
  }
  const answers = await Promise.all(
    ["chain", "history", "verify"].map((route) =>
      get(`/batches/NAB-2026-CCCC/${route}`),
    ),
  );
  assert.deepEqual(
    answers.map((answer) => answer.status),
    [200, 200, 200],
  );
  assert.equal(reached, 5);
});

test("the fourth batch is refused with CAPTCHA_REQUIRED before the route runs", async () => {
  await withCaptcha();
  for (const id of ["NAB-2026-AAAA", "NAB-2026-BBBB", "NAB-2026-CCCC"]) {
    await get(`/batches/${id}/chain`);
  }
  const refused = await get("/batches/NAB-2026-DDDD/chain");
  assert.equal(refused.status, 429);
  assert.deepEqual(await refused.json(), {
    error: "complete the CAPTCHA to continue looking up batches",
    code: "CAPTCHA_REQUIRED",
  });
  assert.equal(reached, 3);

  const profile = await get(
    "/participants/0x1111111111111111111111111111111111111111/profile",
  );
  assert.equal(profile.status, 429);
  assert.equal((await get("/batches/NAB-2026-AAAA/history")).status, 200);
});

test("a request the skip check accepts needs no CAPTCHA and is not counted", async () => {
  const { client } = await withCaptcha({
    skip: async (req) => req.get("authorization") === "Bearer member",
  });
  const member = { authorization: "Bearer member" };
  for (const id of ["NAB-2026-AAAA", "NAB-2026-BBBB", "NAB-2026-CCCC"]) {
    assert.equal((await get(`/batches/${id}/chain`, member)).status, 200);
  }
  assert.equal((await get("/batches/NAB-2026-DDDD/chain", member)).status, 200);
  assert.equal(client.sets.size, 0);

  for (const id of ["NAB-2026-EEEE", "NAB-2026-FFFF", "NAB-2026-GGGG"]) {
    assert.equal((await get(`/batches/${id}/chain`)).status, 200);
  }
  assert.equal(
    (
      await get("/batches/NAB-2026-HHHH/chain", {
        authorization: "Bearer stranger",
      })
    ).status,
    429,
  );
  assert.equal(reached, 7);
});

test("a list verify counts each batch in it", async () => {
  await withCaptcha();
  assert.equal(
    (await verifyMany(["NAB-2026-AAAA", "NAB-2026-BBBB", "NAB-2026-AAAA"]))
      .status,
    200,
  );
  assert.equal(
    (await verifyMany(["NAB-2026-CCCC", "NAB-2026-DDDD"])).status,
    429,
  );
  assert.equal((await verifyMany(["NAB-2026-CCCC"])).status, 200);
});

test("a valid token lets the IP through for the window, a bad one does not", async () => {
  const { client, tokens } = await withCaptcha();
  for (const id of ["NAB-2026-AAAA", "NAB-2026-BBBB", "NAB-2026-CCCC"]) {
    await get(`/batches/${id}/chain`);
  }
  const bad = await get("/batches/NAB-2026-DDDD/chain", {
    "X-Captcha-Token": "bad",
  });
  assert.equal(bad.status, 429);
  const tooLong = await get("/batches/NAB-2026-DDDD/chain", {
    "X-Captcha-Token": "x".repeat(4097),
  });
  assert.equal(tooLong.status, 429);
  assert.deepEqual(tokens, ["bad"]);

  const good = await get("/batches/NAB-2026-DDDD/chain", {
    "X-Captcha-Token": "good",
  });
  assert.equal(good.status, 200);
  assert.equal((await get("/batches/NAB-2026-EEEE/chain")).status, 200);
  assert.deepEqual(tokens, ["bad", "good"]);
  assert.ok(client.values.has("captcha:pass:::ffff:127.0.0.1"));
  assert.equal(client.values.has("captcha:required:::ffff:127.0.0.1"), false);
});

test("an unreachable CAPTCHA service is a 503, an unreachable Redis lets the lookup through", async () => {
  const { client } = await withCaptcha({ freeLookups: 1 });
  await get("/batches/NAB-2026-AAAA/chain");
  const down = await get("/batches/NAB-2026-BBBB/chain", {
    "X-Captcha-Token": "broken",
  });
  assert.equal(down.status, 503);
  assert.equal((await down.json()).code, "CAPTCHA_UNAVAILABLE");

  client.exists = async () => {
    throw new Error("redis down");
  };
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(args.join(" "));
  try {
    assert.equal((await get("/batches/NAB-2026-BBBB/chain")).status, 200);
  } finally {
    console.error = original;
  }
  assert.match(errors[0], /captcha check skipped: redis down/);
});

test("apiRateLimit answers 429 with Retry-After and skips the health check", async () => {
  await serve((app) => app.use(apiRateLimit({ limit: 2 })));
  assert.equal((await get("/other")).status, 200);
  assert.equal((await get("/other")).status, 200);
  const limited = await get("/other");
  assert.equal(limited.status, 429);
  assert.deepEqual(await limited.json(), {
    error: "too many requests; try again in a minute",
    code: "TOO_MANY_REQUESTS",
  });
  const retryAfter = Number(limited.headers.get("retry-after"));
  assert.ok(retryAfter >= 1 && retryAfter <= 60, String(retryAfter));
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await get("/health")).status, 200);
  }
});
