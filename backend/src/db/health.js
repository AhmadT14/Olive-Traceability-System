import { sql } from "drizzle-orm";
import { withTimeout } from "../chain/startup.js";

const defaultDb = async () => (await import("./db.js")).db;

export async function checkDatabaseHealth(
  exec,
  { timeoutMs = 2_000, now = () => performance.now() } = {},
) {
  const started = now();
  try {
    const database = exec ?? (await defaultDb());
    await withTimeout(database.execute(sql`select 1`), timeoutMs);
    return { ok: true, latencyMs: Math.round(now() - started) };
  } catch (err) {
    return {
      ok: false,
      error: err.message,
      latencyMs: Math.round(now() - started),
    };
  }
}
