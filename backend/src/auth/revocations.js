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

const store = createRevocationStore();

export const revokeSession = (sid, authTime) =>
  store.revokeSession(sid, authTime);
export const revokeWallet = (address) => store.revokeWallet(address);
export const isRevoked = (session) => store.isRevoked(session);
