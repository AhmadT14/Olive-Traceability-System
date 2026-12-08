import { test, describe } from "vitest";
import assert from "node:assert/strict";
import { stubModule, stubReader } from "../support/stubModule.js";
import { createRedisNonceStore } from "../../src/auth/nonces.js";
import { createRedisRevocationStore } from "../../src/auth/revocations.js";
import { SESSION_MAX_SECONDS, signToken } from "../../src/auth/tokens.js";

const config = { JWT_SECRET: "a-test-secret-that-is-at-least-32-characters" };
stubModule("config.js", [], { config });
stubReader();
stubModule("chain/contracts.js", [], {
  provider: {},
  registry: {},
  batchCustody: {},
});
stubModule("services/participant.service.js", ["readRoles"]);
const { requireAuth } = await import("../../src/auth/middleware.js");
const { useRedisRevocations } = await import("../../src/auth/revocations.js");
const { useRedisNonces } = await import("../../src/auth/nonces.js");
const { createLoginNonce, logout } =
  await import("../../src/services/auth.service.js");
const { authRateLimit } = await import("../../src/api/security.js");
const { checkRedisHealth } =
  await import("../../src/api/routes/health.routes.js");

const A = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const B = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";

function fakeRedis(clock) {
  const data = new Map();
  const live = (key) => {
    const entry = data.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= clock.ms) {
      data.delete(key);
      return null;
    }
    return entry;
  };
  return {
    data,
    async set(key, value, { expiration }) {
      const ms =
        expiration.type === "PX" ? expiration.value : expiration.value * 1000;
      data.set(key, { value, expiresAt: clock.ms + ms, ttl: expiration });
      return "OK";
    },
    async getDel(key) {
      const entry = live(key);
      data.delete(key);
      return entry ? entry.value : null;
    },
    async mGet(keys) {
      return keys.map((key) => live(key)?.value ?? null);
    },
  };
}

const down = () => {
  const fail = async () => {
    throw new Error("The client is closed");
  };
  return {
    set: fail,
    getDel: fail,
    mGet: fail,
    ping: fail,
    sendCommand: fail,
  };
};

const clockAt = (ms) => ({ ms });

describe("Redis nonce store", () => {
  test("a nonce is accepted once, whatever the case of the address", async () => {
    const clock = clockAt(1_000_000);
    const client = fakeRedis(clock);
    const store = createRedisNonceStore(client, { now: () => clock.ms });

    const entry = await store.create(A);
    assert.match(entry.nonce, /^[0-9a-f]{32}$/);
    const stored = client.data.get(`nonce:${A.toLowerCase()}`);
    assert.deepEqual(stored.ttl, { type: "PX", value: 300_000 });

    assert.deepEqual(await store.consume(A.toLowerCase()), entry);
    assert.equal(await store.consume(A), null);
  });

  test("a new request replaces the earlier nonce, and each wallet has its own", async () => {
    const clock = clockAt(1_000_000);
    const store = createRedisNonceStore(fakeRedis(clock), {
      now: () => clock.ms,
    });
    await store.create(A);
    const second = await store.create(A);
    const other = await store.create(B);
    assert.deepEqual(await store.consume(A), second);
    assert.deepEqual(await store.consume(B), other);
  });

  test("a nonce expires after five minutes", async () => {
    const clock = clockAt(1_000_000);
    const store = createRedisNonceStore(fakeRedis(clock), {
      now: () => clock.ms,
    });
    await store.create(A);
    clock.ms += 300_000;
    assert.equal(await store.consume(A), null);
  });
});

describe("Redis revocation store", () => {
  const seconds = (clock) => () => Math.floor(clock.ms / 1000);

  test("a revoked session is kept until the session limit and no longer", async () => {
    const clock = clockAt(1_000_000_000);
    const client = fakeRedis(clock);
    const store = createRedisRevocationStore(client, { now: seconds(clock) });
    const authTime = seconds(clock)() - 3600;
    const session = { sid: "s1", address: A, authTime };

    assert.equal(await store.isRevoked(session), false);
    await store.revokeSession("s1", authTime);
    assert.deepEqual(client.data.get("revoked:s1").ttl, {
      type: "EX",
      value: SESSION_MAX_SECONDS - 3600,
    });
    assert.equal(await store.isRevoked(session), true);
    assert.equal(await store.isRevoked({ ...session, sid: "s2" }), false);

    await store.revokeSession("old", seconds(clock)() - SESSION_MAX_SECONDS);
    assert.equal(client.data.has("revoked:old"), false);
  });

  test("a wallet sign-out ends sessions that started before it, not later ones", async () => {
    const clock = clockAt(1_000_000_000);
    const client = fakeRedis(clock);
    const store = createRedisRevocationStore(client, { now: seconds(clock) });
    const now = seconds(clock)();

    await store.revokeWallet(A);
    assert.deepEqual(client.data.get(`signout:${A.toLowerCase()}`).ttl, {
      type: "EX",
      value: SESSION_MAX_SECONDS,
    });
    assert.equal(
      await store.isRevoked({ sid: "a", address: A, authTime: now - 10 }),
      true,
    );
    assert.equal(
      await store.isRevoked({ sid: "b", address: B, authTime: now - 10 }),
      false,
    );
    assert.equal(
      await store.isRevoked({ sid: "c", address: A, authTime: now + 1 }),
      false,
    );
  });
});

describe("when Redis is down", () => {
  test("an authenticated request answers 503", async () => {
    useRedisRevocations(down());
    const token = signToken({ address: A, roles: [] }, config.JWT_SECRET);
    let status;
    let body;
    let passed = false;
    const res = {
      status(code) {
        status = code;
        return this;
      },
      json(value) {
        body = value;
        return this;
      },
    };
    const logged = console.error;
    console.error = () => {};
    try {
      await requireAuth(
        { headers: { authorization: `Bearer ${token}` } },
        res,
        () => {
          passed = true;
        },
      );
    } finally {
      console.error = logged;
    }
    assert.equal(passed, false);
    assert.equal(status, 503);
    assert.deepEqual(body, {
      error: "session store unavailable",
      code: "SESSION_STORE_UNAVAILABLE",
    });
  });

  test("asking for a nonce and signing out answer 503", async () => {
    useRedisNonces(down());
    useRedisRevocations(down());
    await assert.rejects(createLoginNonce({ address: A }), {
      status: 503,
      message: "session store unavailable",
    });
    await assert.rejects(
      logout({ sessionId: "s1", authTime: Math.floor(Date.now() / 1000) }),
      {
        status: 503,
      },
    );
  });

  test("the sign-in rate limit answers 503", async () => {
    const limiter = authRateLimit({ name: "nonce", client: down() });
    const result = await new Promise((resolve) => {
      const res = {
        headersSent: false,
        req: { id: "t" },
        status(code) {
          this.code = code;
          return this;
        },
        json(value) {
          resolve({ status: this.code, body: value });
          return this;
        },
        setHeader() {},
        append() {},
      };
      const logged = console.error;
      console.error = () => {};
      limiter({ ip: "10.0.0.1", app: { get: () => false } }, res, () =>
        resolve({ status: "passed" }),
      ).finally?.(() => {
        console.error = logged;
      });
    });
    assert.deepEqual(result, {
      status: 503,
      body: {
        error: "session store unavailable",
        code: "SESSION_STORE_UNAVAILABLE",
      },
    });
  });

  test("the health check reports Redis as down", async () => {
    const health = await checkRedisHealth(down());
    assert.equal(health.ok, false);
    assert.equal(health.error, "The client is closed");
    assert.equal(
      (await checkRedisHealth({ ping: async () => "PONG" })).ok,
      true,
    );
  });
});
