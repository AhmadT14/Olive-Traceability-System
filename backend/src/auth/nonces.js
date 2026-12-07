import { randomBytes } from "node:crypto";
import { getAddress } from "ethers";

const TTL_MS = 5 * 60 * 1000;

const MAX_ENTRIES = 10_000;

const STATEMENT = "Sign in to Olive Traceability.";

// Builds the sign-in message a wallet signs.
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

// Creates an in-memory nonce store with expiry and a size limit.
export function createNonceStore({
  ttlMs = TTL_MS,
  maxEntries = MAX_ENTRIES,
  now = Date.now,
} = {}) {
  const store = new Map();

  // Deletes expired nonces.
  function sweepExpired() {
    const current = now();
    for (const [key, entry] of store) {
      if (entry.expiresAt <= current) store.delete(key);
    }
  }

  return {
    // Issues a new nonce for an address, replacing any earlier one.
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

    // Removes and returns an address's nonce if it has not expired.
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

// Creates a Redis-backed nonce store.
export function createRedisNonceStore(
  client,
  { ttlMs = TTL_MS, now = Date.now } = {},
) {
  const keyOf = (address) => `nonce:${address.toLowerCase()}`;

  return {
    // Issues a new nonce for an address in Redis.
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

    // Takes an address's nonce from Redis if it has not expired.
    async consume(address) {
      const raw = await client.getDel(keyOf(address));
      if (!raw) return null;
      const entry = JSON.parse(raw);
      return entry.expiresAt <= now() ? null : entry;
    },
  };
}

let store = createNonceStore();

// Switches nonce storage to Redis.
export function useRedisNonces(client) {
  store = createRedisNonceStore(client);
}

// Issues a sign-in nonce for an address.
export const createNonce = async (address) => store.create(address);
// Uses up an address's sign-in nonce.
export const consumeNonce = async (address) => store.consume(address);
