import { test } from "vitest";
import assert from "node:assert/strict";
import { createAnswerCache } from "../../src/chain/answerCache.js";

function fakeRedis() {
  const values = new Map();
  const writes = [];
  return {
    values,
    writes,
    async get(key) {
      return values.has(key) ? values.get(key) : null;
    },
    async set(key, value, options) {
      writes.push({ key, options });
      values.set(key, value);
    },
  };
}

test("a stored answer is served without running the work", async () => {
  const client = fakeRedis();
  const cache = createAnswerCache({ client });
  let runs = 0;
  const work = async () => {
    runs += 1;
    return { when: new Date("2026-12-13T10:00:00Z"), status: "verified" };
  };

  const first = await cache.get("verify:NAB-2026-AAAA", work);
  const second = await cache.get("verify:NAB-2026-AAAA", work);

  assert.equal(runs, 1);
  assert.equal(first.status, "verified");
  assert.deepEqual(second, {
    when: "2026-12-13T10:00:00.000Z",
    status: "verified",
  });
  assert.deepEqual(client.writes, [
    { key: "verify:NAB-2026-AAAA", options: { EX: 30 } },
  ]);
});

test("requests for one key at the same time share one run", async () => {
  const cache = createAnswerCache({});
  let runs = 0;
  let finish;
  const work = () => {
    runs += 1;
    return new Promise((resolve) => {
      finish = resolve;
    });
  };

  const waiting = [cache.get("a", work), cache.get("a", work)];
  await Promise.resolve();
  finish("done");
  assert.deepEqual(await Promise.all(waiting), ["done", "done"]);
  assert.equal(runs, 1);

  await cache.get("a", async () => {
    runs += 1;
    return "again";
  });
  assert.equal(runs, 2);
});

test("a failed run is not stored and the next request runs again", async () => {
  const client = fakeRedis();
  const cache = createAnswerCache({ client });
  await assert.rejects(
    cache.get("k", async () => {
      throw new Error("chain down");
    }),
    /chain down/,
  );
  assert.equal(client.values.size, 0);
  assert.equal(await cache.get("k", async () => "ok"), "ok");
});

test("a Redis failure falls back to running the work", async () => {
  const client = {
    async get() {
      throw new Error("redis down");
    },
    async set() {
      throw new Error("redis down");
    },
  };
  const cache = createAnswerCache({ client });
  const logged = [];
  const error = console.error;
  console.error = (line) => logged.push(line);
  try {
    assert.equal(await cache.get("k", async () => "fresh"), "fresh");
  } finally {
    console.error = error;
  }
  assert.equal(logged.length, 2);
});
