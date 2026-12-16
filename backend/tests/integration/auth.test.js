import { beforeEach, describe, expect, it } from "vitest";
import { Wallet } from "ethers";
import jwt from "jsonwebtoken";
import {
  getRegistryOwner,
  hasAdminRole,
  hasRole,
} from "../../src/chain/reader.js";
import { config } from "../../src/config.js";
import { listen, tokenFor, useApp } from "./app.js";

const request = useApp();

beforeEach(() => {
  hasRole.mockImplementation(async (role) => role === "MILL");
  hasAdminRole.mockResolvedValue(false);
});

async function signIn(wallet = Wallet.createRandom(), send = request) {
  const nonce = await send("POST", "/auth/nonce", {
    body: { address: wallet.address },
  });
  const signature = await wallet.signMessage(nonce.body.message);
  return send("POST", "/auth/login", {
    body: { address: wallet.address, signature },
  });
}

describe("POST /auth/nonce", () => {
  it("returns a sign-in message for the address", async () => {
    const wallet = Wallet.createRandom();
    const { status, body } = await request("POST", "/auth/nonce", {
      body: { address: wallet.address },
    });
    expect(status).toBe(200);
    expect(body.address).toBe(wallet.address);
    expect(body.message).toContain(wallet.address);
    expect(body.message).toContain(body.nonce);
    expect(body.message).toContain(`Chain ID: ${config.CHAIN_ID}`);
  });

  it("rejects a malformed address with 422", async () => {
    const { status, body } = await request("POST", "/auth/nonce", {
      body: { address: "0x123" },
    });
    expect(status).toBe(422);
    expect(body.error).toBe("invalid address");
  });

  it("answers 400 for a body that is not JSON", async () => {
    const { status, body } = await request("POST", "/auth/nonce", {
      body: "{not json",
      headers: { "Content-Type": "application/json" },
    });
    expect(status).toBe(400);
    expect(body).toEqual({ error: "invalid JSON body", code: "INVALID_JSON" });
  });
});

describe("POST /auth/login", () => {
  it("signs in with a valid signature and returns the chain roles", async () => {
    hasAdminRole.mockResolvedValue(true);
    const wallet = Wallet.createRandom();
    const { status, body } = await signIn(wallet);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      address: wallet.address,
      roles: ["MILL"],
      isAdmin: true,
      isOwner: false,
    });
    const claims = jwt.decode(body.token);
    expect(claims.address).toBe(wallet.address);
    expect(claims.roles).toEqual(["MILL"]);
    expect(typeof claims.sid).toBe("string");
    expect(new Date(body.expiresAt).getTime()).toBe(claims.exp * 1000);
  });

  it("rejects a signature from another wallet", async () => {
    const wallet = Wallet.createRandom();
    const nonce = await request("POST", "/auth/nonce", {
      body: { address: wallet.address },
    });
    const signature = await Wallet.createRandom().signMessage(
      nonce.body.message,
    );
    const { status, body } = await request("POST", "/auth/login", {
      body: { address: wallet.address, signature },
    });
    expect(status).toBe(401);
    expect(body.error).toBe("signature does not match address");
  });

  it("does not accept the same nonce twice", async () => {
    const wallet = Wallet.createRandom();
    const nonce = await request("POST", "/auth/nonce", {
      body: { address: wallet.address },
    });
    const signature = await wallet.signMessage(nonce.body.message);
    const login = () =>
      request("POST", "/auth/login", {
        body: { address: wallet.address, signature },
      });
    expect((await login()).status).toBe(200);
    const again = await login();
    expect(again.status).toBe(401);
    expect(again.body.error).toBe("nonce missing or expired");
  });

  it("requires a signature", async () => {
    const { status, body } = await request("POST", "/auth/login", {
      body: { address: Wallet.createRandom().address },
    });
    expect(status).toBe(422);
    expect(body.error).toBe("missing signature");
  });

  it("answers 503 when the chain cannot be read", async () => {
    hasRole.mockRejectedValue(new Error("rpc down"));
    const { status, body } = await signIn();
    expect(status).toBe(503);
    expect(body.error).toBe("chain unavailable");
  });
});

describe("bearer sessions", () => {
  const address = Wallet.createRandom().address;

  it("GET /auth/me reads the roles, admin and owner flags again", async () => {
    hasAdminRole.mockResolvedValue(true);
    getRegistryOwner.mockResolvedValue(address.toLowerCase());
    const { status, body } = await request("GET", "/auth/me", {
      token: tokenFor(address, ["FARMER"]),
    });
    expect(status).toBe(200);
    expect(body).toMatchObject({
      address,
      roles: ["MILL"],
      isAdmin: true,
      isOwner: true,
    });
  });

  it("rejects a request without a token", async () => {
    const { status, body } = await request("GET", "/auth/me");
    expect(status).toBe(401);
    expect(body.error).toBe("missing token");
  });

  it("rejects a token signed with another secret or already expired", async () => {
    const forged = jwt.sign({ address, sid: "x" }, "another-secret");
    const expired = tokenFor(address, [], {
      now: Math.floor(Date.now() / 1000) - 2 * 60 * 60,
    });
    for (const token of [forged, expired, "not-a-jwt"]) {
      const { status, body } = await request("GET", "/auth/me", { token });
      expect(status).toBe(401);
      expect(body.error).toBe("invalid or expired token");
    }
  });

  it("POST /auth/refresh keeps the session id and sign-in time", async () => {
    const authTime = Math.floor(Date.now() / 1000) - 600;
    const token = tokenFor(address, [], { authTime, sessionId: "session-1" });
    const { status, body } = await request("POST", "/auth/refresh", { token });
    expect(status).toBe(200);
    const claims = jwt.decode(body.token);
    expect(claims.sid).toBe("session-1");
    expect(claims.auth_time).toBe(authTime);
    expect(body.roles).toEqual(["MILL"]);
  });

  it("POST /auth/logout signs out that session only", async () => {
    const { body: session } = await signIn();
    const { body: other } = await signIn();
    const logout = await request("POST", "/auth/logout", {
      token: session.token,
    });
    expect(logout.status).toBe(204);
    expect(logout.body).toBe("");

    const after = await request("GET", "/auth/me", { token: session.token });
    expect(after.status).toBe(401);
    expect(after.body.error).toBe("session signed out");
    expect(
      (await request("GET", "/auth/me", { token: other.token })).status,
    ).toBe(200);
  });
});

describe("sign-in rate limit", () => {
  it("answers 429 after 20 nonce requests a minute", async () => {
    const { request: fresh, close } = await listen();
    try {
      const body = { address: Wallet.createRandom().address };
      const statuses = [];
      for (let i = 0; i < 21; i += 1) {
        statuses.push((await fresh("POST", "/auth/nonce", { body })).status);
      }
      expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
      expect(statuses[20]).toBe(429);
    } finally {
      await close();
    }
  });
});

describe("unknown routes", () => {
  it("answer 404 with the error shape", async () => {
    const { status, body } = await request("GET", "/no-such-route");
    expect(status).toBe(404);
    expect(body).toEqual({ error: "not found", code: "NOT_FOUND" });
  });
});
