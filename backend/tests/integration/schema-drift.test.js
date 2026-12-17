import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { config } from "../../src/config.js";

const run = promisify(execFile);
const backendFolder = fileURLToPath(new URL("../..", import.meta.url));
const drizzleKit = join(
  dirname(createRequire(import.meta.url).resolve("drizzle-kit")),
  "bin.cjs",
);

const DESCRIBE = `
  SELECT 'column ' || table_name || '.' || column_name || ' ' || data_type
    || ' length=' || coalesce(character_maximum_length::text, '-')
    || ' nullable=' || is_nullable
    || ' default=' || coalesce(column_default, '-')
    || ' identity=' || is_identity AS line
  FROM information_schema.columns
  WHERE table_schema = current_schema()
  UNION ALL
  SELECT 'constraint ' || conrelid::regclass::text || ' ' || conname || ' '
    || pg_get_constraintdef(oid)
  FROM pg_constraint
  WHERE connamespace = current_schema()::regnamespace AND contype <> 'n'
  UNION ALL
  SELECT 'index ' || replace(indexdef, current_schema() || '.', '')
  FROM pg_indexes
  WHERE schemaname = current_schema()
  ORDER BY 1
`;

let client;

beforeAll(async () => {
  client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
});

afterAll(async () => {
  await client.end();
});

async function describeSchema(name) {
  await client.query(`SET LOCAL search_path TO "${name}"`);
  const { rows } = await client.query(DESCRIBE);
  return rows.map(({ line }) => line);
}

it("the migrations build exactly the database that schema.js describes", async () => {
  const { stdout } = await run(process.execPath, [drizzleKit, "export"], {
    cwd: backendFolder,
    env: { ...process.env, DATABASE_URL: config.DATABASE_URL },
  });

  await client.query("BEGIN");
  try {
    const migrated = await describeSchema("public");
    await client.query("CREATE SCHEMA schema_js");
    await client.query("SET LOCAL search_path TO schema_js");
    await client.query(stdout);
    const declared = await describeSchema("schema_js");

    expect(declared.length).toBeGreaterThan(0);
    expect(migrated).toEqual(declared);
  } finally {
    await client.query("ROLLBACK");
  }
});
