import { SESSION_MAX_SECONDS, nowInSeconds } from "./tokens.js";

export function createRevocationStore({ now = nowInSeconds } = {}) {
  const sessions = new Map();
  const wallets = new Map();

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
    revokeSession(sid, authTime) {
      sweepExpired();
      sessions.set(sid, authTime);
    },

    revokeWallet(address) {
      sweepExpired();
      wallets.set(address.toLowerCase(), now());
    },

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

export function createRedisRevocationStore(
  client,
  { now = nowInSeconds } = {},
) {
  const sessionKey = (sid) => `revoked:${sid}`;
  const walletKey = (address) => `signout:${address.toLowerCase()}`;

  return {
    async revokeSession(sid, authTime) {
      const seconds = authTime + SESSION_MAX_SECONDS - now();
      if (seconds <= 0) return;
      await client.set(sessionKey(sid), "1", {
        expiration: { type: "EX", value: seconds },
      });
    },

    async revokeWallet(address) {
      await client.set(walletKey(address), String(now()), {
        expiration: { type: "EX", value: SESSION_MAX_SECONDS },
      });
    },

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

export function useRedisRevocations(client) {
  store = createRedisRevocationStore(client);
}

export const revokeSession = async (sid, authTime) =>
  store.revokeSession(sid, authTime);
export const revokeWallet = async (address) => store.revokeWallet(address);
export const isRevoked = async (session) => store.isRevoked(session);
