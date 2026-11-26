import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { config } from "../config.js";

const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
pool.on("error", (err) => {
  console.error("database connection lost:", err.message);
});

export const db = drizzle({ client: pool });

export const closeDb = () => pool.end();
