import { fileURLToPath } from "node:url";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const migrationsFolder = fileURLToPath(
  new URL("../../migrations", import.meta.url),
);

export default async function setup(project) {
  const url = project.config.env.DATABASE_URL;
  const name = url && new URL(url).pathname.slice(1);
  if (!name?.endsWith("_test")) {
    throw new Error(
      `Refusing to reset "${url ?? ""}": the test database name must end in _test`,
    );
  }

  await createDatabaseIfMissing(url, name);

  const pool = new pg.Pool({ connectionString: url });
  try {
    await pool.query(
      "DROP SCHEMA IF EXISTS drizzle CASCADE; DROP SCHEMA public CASCADE; CREATE SCHEMA public;",
    );
    await migrate(drizzle({ client: pool }), { migrationsFolder });
  } finally {
    await pool.end();
  }
}

async function createDatabaseIfMissing(url, name) {
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const exists = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [name],
    );
    if (exists.rowCount === 0) {
      await client.query(`CREATE DATABASE "${name}"`);
    }
  } finally {
    await client.end();
  }
}
