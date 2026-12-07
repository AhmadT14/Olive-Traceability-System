import { SESSION_MAX_SECONDS, nowInSeconds } from "./tokens.js";

// Creates an in-memory store of signed-out sessions and wallets.
export function createRevocationStore({ now = nowInSeconds } = {}) {
  const sessions = new Map();
  const wallets = new Map();

  // Deletes revocations older than the longest session.
  function sweepExpired() {
    const current = now();
    for (const [sid, authTime] of sessions) {
      if (authTime + SESSION_MAX_SECONDS <= current) sessions.delete(sid);
    }
    for (const [address, cutoff] of wallets) {
      if (cutoff + SESSION_MAX_SECONDS <= current) wallets.delete(address);
    }
  }

  return {
    // Marks one session as signed out.
    revokeSession(sid, authTime) {
      sweepExpired();
      sessions.set(sid, authTime);
    },

    // Signs out every session of a wallet started before now.
    revokeWallet(address) {
      sweepExpired();
      wallets.set(address.toLowerCase(), now());
    },

    // Tells whether a session was signed out.
    isRevoked({ sid, address, authTime }) {
      if (sessions.has(sid)) return true;
      const cutoff = wallets.get(address.toLowerCase());
      return cutoff !== undefined && authTime <= cutoff;
    },

    get size() {
      return sessions.size + wallets.size;
    },
  };
}

// Creates a Redis-backed store of signed-out sessions and wallets.
export function createRedisRevocationStore(
  client,
  { now = nowInSeconds } = {},
) {
  const sessionKey = (sid) => `revoked:${sid}`;
  const walletKey = (address) => `signout:${address.toLowerCase()}`;

  return {
    // Marks one session as signed out in Redis until it would expire.
    async revokeSession(sid, authTime) {
      const seconds = authTime + SESSION_MAX_SECONDS - now();
      if (seconds <= 0) return;
      await client.set(sessionKey(sid), "1", {
        expiration: { type: "EX", value: seconds },
      });
    },

    // Signs out every session of a wallet started before now, in Redis.
    async revokeWallet(address) {
      await client.set(walletKey(address), String(now()), {
        expiration: { type: "EX", value: SESSION_MAX_SECONDS },
      });
    },

    // Tells whether a session was signed out, from Redis.
    async isRevoked({ sid, address, authTime }) {
      const [revoked, cutoff] = await client.mGet([
        sessionKey(sid),
        walletKey(address),
      ]);
      return (
        revoked !== null || (cutoff !== null && authTime <= Number(cutoff))
      );
    },
  };
}

let store = createRevocationStore();

// Switches revocation storage to Redis.
export function useRedisRevocations(client) {
  store = createRedisRevocationStore(client);
}

// Signs out one session.
export const revokeSession = async (sid, authTime) =>
  store.revokeSession(sid, authTime);
// Signs out every current session of a wallet.
export const revokeWallet = async (address) => store.revokeWallet(address);
// Tells whether a session was signed out.
export const isRevoked = async (session) => store.isRevoked(session);
