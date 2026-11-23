import { randomBytes } from "node:crypto";
import { getAddress } from "ethers";

const TTL_MS = 5 * 60 * 1000;

const MAX_ENTRIES = 10_000;

const STATEMENT = "Sign in to Olive Traceability.";

export function buildMessage({
  domain,
  uri,
  address,
  chainId,
  nonce,
  issuedAt,
  expiresAt,
}) {
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    getAddress(address),
    "",
    STATEMENT,
    "",
    `URI: ${uri}`,
    "Version: 1",
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date(issuedAt).toISOString()}`,
    `Expiration Time: ${new Date(expiresAt).toISOString()}`,
  ].join("\n");
}

export function createNonceStore({
  ttlMs = TTL_MS,
  maxEntries = MAX_ENTRIES,
  now = Date.now,
} = {}) {
  const store = new Map();

  function sweepExpired() {
    const current = now();
    for (const [key, entry] of store) {
      if (entry.expiresAt <= current) store.delete(key);
    }
  }

  return {
    create(address) {
      const key = address.toLowerCase();
      store.delete(key);
      if (store.size >= maxEntries) sweepExpired();
      // Still full of live entries: drop the oldest rather than grow.
      while (store.size >= maxEntries) {
        store.delete(store.keys().next().value);
      }
      const issuedAt = now();
      const entry = {
        nonce: randomBytes(16).toString("hex"),
        issuedAt,
        expiresAt: issuedAt + ttlMs,
      };
      store.set(key, entry);
      return entry;
    },

    consume(address) {
      const key = address.toLowerCase();
      const entry = store.get(key);
      store.delete(key);
      if (!entry || entry.expiresAt <= now()) return null;
      return entry;
    },

    get size() {
      return store.size;
    },
  };
}

export function createRedisNonceStore(
  client,
  { ttlMs = TTL_MS, now = Date.now } = {},
) {
  const keyOf = (address) => `nonce:${address.toLowerCase()}`;

  return {
    async create(address) {
      const issuedAt = now();
      const entry = {
        nonce: randomBytes(16).toString("hex"),
        issuedAt,
        expiresAt: issuedAt + ttlMs,
      };
      await client.set(keyOf(address), JSON.stringify(entry), {
        expiration: { type: "PX", value: ttlMs },
      });
      return entry;
    },

    async consume(address) {
      const raw = await client.getDel(keyOf(address));
      if (!raw) return null;
      const entry = JSON.parse(raw);
      return entry.expiresAt <= now() ? null : entry;
    },
  };
}

let store = createNonceStore();

export function useRedisNonces(client) {
  store = createRedisNonceStore(client);
}

export const createNonce = async (address) => store.create(address);
export const consumeNonce = async (address) => store.consume(address);
