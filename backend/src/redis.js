import { createClient } from "redis";

const CONNECT_TIMEOUT_MS = 5_000;
const MAX_RECONNECT_DELAY_MS = 2_000;

let client = null;

// Returns the connected Redis client, or null.
export const redisClient = () => client;

// Connects to Redis with a timeout and capped reconnect delay.
export async function connectRedis(url) {
  const connecting = createClient({
    url,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: CONNECT_TIMEOUT_MS,
      reconnectStrategy: (retries) =>
        Math.min(retries * 100, MAX_RECONNECT_DELAY_MS),
    },
  });
  connecting.on("error", (err) => {
    if (client) console.error(`redis error: ${err.message}`);
  });
  await connecting.connect();
  client = connecting;
  return client;
}

// Closes the Redis connection if one is open.
export async function closeRedis() {
  if (!client) return;
  const closing = client;
  client = null;
  await closing.close();
}
