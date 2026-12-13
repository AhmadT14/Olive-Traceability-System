const TTL_SECONDS = 30;

export function createAnswerCache({ client = null, ttlSeconds = TTL_SECONDS }) {
  const running = new Map();

  async function readStored(key) {
    if (!client) return undefined;
    try {
      const stored = await client.get(key);
      return stored === null ? undefined : JSON.parse(stored);
    } catch (err) {
      console.error(`answer cache read skipped: ${err?.message ?? err}`);
      return undefined;
    }
  }

  async function store(key, value) {
    if (!client) return;
    try {
      await client.set(key, JSON.stringify(value), { EX: ttlSeconds });
    } catch (err) {
      console.error(`answer cache write skipped: ${err?.message ?? err}`);
    }
  }

  async function compute(key, work) {
    if (running.has(key)) return running.get(key);
    const pending = (async () => {
      const value = await work();
      await store(key, value);
      return value;
    })().finally(() => running.delete(key));
    running.set(key, pending);
    return pending;
  }

  return {
    async get(key, work) {
      const stored = await readStored(key);
      if (stored !== undefined) return stored;
      return compute(key, work);
    },
  };
}

let cache = createAnswerCache({});

export function useRedisAnswerCache(client) {
  cache = createAnswerCache({ client });
}

export const cachedAnswer = (key, work) => cache.get(`answer:${key}`, work);
