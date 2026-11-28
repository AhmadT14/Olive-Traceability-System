import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ created: [], failConnect: false }));

vi.mock("redis", () => ({
  createClient: (options) => {
    const handlers = {};
    const client = {
      options,
      handlers,
      closed: 0,
      on: (event, handler) => {
        handlers[event] = handler;
        return client;
      },
      connect: async () => {
        if (state.failConnect) throw new Error("unreachable");
      },
      close: async () => {
        client.closed += 1;
      },
    };
    state.created.push(client);
    return client;
  },
}));

const { closeRedis, connectRedis, redisClient } =
  await import("../../src/redis.js");

const URL = "redis://localhost:6379";

beforeEach(async () => {
  await closeRedis();
  state.created.length = 0;
  state.failConnect = false;
});

describe("connectRedis", () => {
  it("connects with a bounded timeout and reconnect delay, and keeps the client", async () => {
    const client = await connectRedis(URL);
    expect(redisClient()).toBe(client);
    expect(client.options.url).toBe(URL);
    expect(client.options.disableOfflineQueue).toBe(true);
    const { connectTimeout, reconnectStrategy } = client.options.socket;
    expect(connectTimeout).toBe(5_000);
    expect(reconnectStrategy(3)).toBe(300);
    expect(reconnectStrategy(1_000)).toBe(2_000);
  });

  it("logs errors only once connected", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    state.failConnect = true;
    await expect(connectRedis(URL)).rejects.toThrow("unreachable");
    state.created[0].handlers.error(new Error("early"));
    expect(error).not.toHaveBeenCalled();

    state.failConnect = false;
    const client = await connectRedis(URL);
    client.handlers.error(new Error("socket closed"));
    expect(error).toHaveBeenCalledWith("redis error: socket closed");
    error.mockRestore();
  });

  it("does not keep a client that failed to connect", async () => {
    state.failConnect = true;
    await expect(connectRedis(URL)).rejects.toThrow("unreachable");
    expect(redisClient()).toBeNull();
  });
});

describe("closeRedis", () => {
  it("does nothing without a client", async () => {
    await closeRedis();
    expect(redisClient()).toBeNull();
  });

  it("closes the client once and forgets it", async () => {
    const client = await connectRedis(URL);
    await closeRedis();
    await closeRedis();
    expect(client.closed).toBe(1);
    expect(redisClient()).toBeNull();
  });
});
