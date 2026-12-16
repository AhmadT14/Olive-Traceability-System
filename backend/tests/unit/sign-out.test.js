import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { stubModule, stubReader } from "../support/stubModule.js";
import { createRevocationStore } from "../../src/auth/revocations.js";
import { SESSION_MAX_SECONDS, signToken } from "../../src/auth/tokens.js";

const config = { JWT_SECRET: "a-test-secret-that-is-at-least-32-characters" };
stubModule("config.js", [], { config });
const reader = stubReader();
const participants = stubModule("services/participant.service.js", [
  "readRoles",
]);
const { hasParticipantSession, requireAuth } =
  await import("../../src/auth/middleware.js");
const { logout, refreshSession, signOutWallet } =
  await import("../../src/services/auth.service.js");

const ADMIN = "0xAAAA000000000000000000000000000000000001";
const USER = "0xBBBB000000000000000000000000000000000002";
const OTHER = "0xCCCC000000000000000000000000000000000003";

beforeEach(() => {
  reader.hasAdminRole = async (address) => address === ADMIN;
  reader.getRegistryOwner = async () => ADMIN;
  participants.readRoles = async () => ["MILL"];
});

async function callAuth(token) {
  const req = { headers: { authorization: `Bearer ${token}` } };
  let status = 200;
  let body;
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
  await requireAuth(req, res, () => {});
  return { status, body, user: req.user };
}

const tokenFor = (address, options) =>
  signToken({ address, roles: ["MILL"] }, config.JWT_SECRET, options);

test("each login gets its own session id and a refresh keeps it", () => {
  const first = jwt.decode(tokenFor(USER));
  const second = jwt.decode(tokenFor(USER));
  assert.equal(typeof first.sid, "string");
  assert.notEqual(first.sid, second.sid);

  const refreshed = jwt.decode(
    tokenFor(USER, { authTime: first.auth_time, sessionId: first.sid }),
  );
  assert.equal(refreshed.sid, first.sid);
});

test("a revoked session is rejected until the session limit has passed", () => {
  let now = 1_000_000;
  const store = createRevocationStore({ now: () => now });
  const session = { sid: "s1", address: USER, authTime: now - 60 };

  assert.equal(store.isRevoked(session), false);
  store.revokeSession("s1", session.authTime);
  assert.equal(store.isRevoked(session), true);
  assert.equal(store.isRevoked({ ...session, sid: "s2" }), false);

  now = session.authTime + SESSION_MAX_SECONDS;
  store.revokeSession("s3", now);
  assert.equal(store.size, 1);
});

test("a wallet sign-out ends sessions that started before it, not later ones", () => {
  let now = 1_000_000;
  const store = createRevocationStore({ now: () => now });
  store.revokeWallet(USER.toLowerCase());

  assert.equal(
    store.isRevoked({ sid: "a", address: USER, authTime: now - 10 }),
    true,
  );
  assert.equal(
    store.isRevoked({ sid: "b", address: OTHER, authTime: now - 10 }),
    false,
  );
  assert.equal(
    store.isRevoked({ sid: "c", address: USER, authTime: now + 1 }),
    false,
  );

  now += SESSION_MAX_SECONDS;
  store.revokeSession("d", now);
  assert.equal(store.size, 1);
});

test("the middleware passes the session id and rejects a token without one", async () => {
  const token = tokenFor(USER);
  const { status, user } = await callAuth(token);
  assert.equal(status, 200);
  assert.equal(user.sessionId, jwt.decode(token).sid);

  const legacy = jwt.sign(
    { address: USER, roles: [], auth_time: Math.floor(Date.now() / 1000) },
    config.JWT_SECRET,
    {
      algorithm: "HS256",
      issuer: "olive-traceability",
      audience: "olive-traceability-api",
      expiresIn: 60,
    },
  );
  assert.deepEqual(await callAuth(legacy), {
    status: 401,
    body: { error: "invalid or expired token", code: "INVALID_TOKEN" },
    user: undefined,
  });
});

test("logout ends the session and its refreshed tokens, not other sessions", async () => {
  const token = tokenFor(USER);
  const other = tokenFor(USER);
  const { user } = await callAuth(token);
  const refreshed = await refreshSession(user);

  await logout(user);

  for (const revoked of [token, refreshed.token]) {
    assert.deepEqual((await callAuth(revoked)).body, {
      error: "session signed out",
      code: "SESSION_SIGNED_OUT",
    });
  }
  assert.equal((await callAuth(other)).status, 200);
});

test("an admin sign-out ends every current session of the wallet only", async () => {
  const past = Math.floor(Date.now() / 1000) - 5;
  const first = tokenFor(OTHER, { now: past });
  const second = tokenFor(OTHER, { now: past });
  const bystander = tokenFor(USER, { now: past });

  const logged = [];
  const info = console.info;
  console.info = (line) => logged.push(line);
  try {
    await signOutWallet({ address: ADMIN }, OTHER);
  } finally {
    console.info = info;
  }
  assert.deepEqual(logged, [`admin ${ADMIN} signed out ${OTHER}`]);

  assert.equal((await callAuth(first)).status, 401);
  assert.equal((await callAuth(second)).status, 401);
  assert.equal((await callAuth(bystander)).status, 200);
  assert.equal(
    (await callAuth(tokenFor(OTHER, { now: past + 10 }))).status,
    200,
  );
});

test("a refreshed token carries the admin flag only for a registry admin", async () => {
  const admin = await refreshSession({
    address: ADMIN,
    authTime: Math.floor(Date.now() / 1000),
    sessionId: "admin-session",
  });
  const member = await refreshSession({
    address: USER,
    authTime: Math.floor(Date.now() / 1000),
    sessionId: "member-session",
  });
  assert.equal(jwt.decode(admin.token).admin, true);
  assert.equal(jwt.decode(member.token).admin, undefined);
});

test("a participant session is a live token with a role or the admin flag", async () => {
  const headers = (token) => ({
    headers: { authorization: `Bearer ${token}` },
  });
  const sign = (claims) => signToken(claims, config.JWT_SECRET);

  assert.equal(await hasParticipantSession(headers(tokenFor(USER))), true);
  assert.equal(
    await hasParticipantSession(
      headers(sign({ address: ADMIN, roles: [], admin: true })),
    ),
    true,
  );
  assert.equal(
    await hasParticipantSession(headers(sign({ address: OTHER, roles: [] }))),
    false,
  );
  assert.equal(await hasParticipantSession({ headers: {} }), false);
  assert.equal(await hasParticipantSession(headers("not-a-token")), false);

  const token = tokenFor(USER);
  const { user } = await callAuth(token);
  await logout(user);
  assert.equal(await hasParticipantSession(headers(token)), false);
});

test("only a registry admin can sign a wallet out", async () => {
  await assert.rejects(signOutWallet({ address: USER }, OTHER), {
    status: 403,
  });
  await assert.rejects(signOutWallet({ address: ADMIN }, "0x123"), {
    status: 400,
  });
  reader.hasAdminRole = async () => {
    throw new Error("rpc down");
  };
  await assert.rejects(signOutWallet({ address: ADMIN }, OTHER), {
    status: 500,
  });
});
