import { afterAll, beforeEach, vi } from "vitest";
import { sql } from "drizzle-orm";
import { closeDb, db } from "../../src/db/db.js";

delete process.env.REDIS_URL;

const { stubFunctions } = vi.hoisted(() => ({
  stubFunctions: (actual) =>
    Object.fromEntries(
      Object.entries(actual).map(([name, value]) => [
        name,
        typeof value === "function" ? vi.fn() : value,
      ]),
    ),
}));

vi.mock("../../src/chain/reader.js", async (importOriginal) =>
  stubFunctions(await importOriginal()),
);
vi.mock("../../src/chain/simulate.js", async (importOriginal) =>
  stubFunctions(await importOriginal()),
);

beforeEach(async () => {
  const { rows } = await db.execute(
    sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
  );
  if (rows.length === 0) return;
  const tables = rows.map(({ tablename }) => `"${tablename}"`).join(", ");
  await db.execute(sql.raw(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`));
});

afterAll(async () => {
  await closeDb();
});
