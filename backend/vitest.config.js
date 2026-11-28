import { existsSync, readFileSync } from "node:fs";
import dotenv from "dotenv";
import { defineConfig } from "vitest/config";

const rootEnv = new URL("../.env", import.meta.url);
const fromFile = existsSync(rootEnv) ? dotenv.parse(readFileSync(rootEnv)) : {};
const devDatabaseUrl =
  process.env.DATABASE_URL ??
  fromFile.DATABASE_URL ??
  "postgres://olive_app:olive_pass@localhost:5432/olive_traceability";
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? `${devDatabaseUrl}_test`;

export default defineConfig({
  test: {
    environment: "node",
    clearMocks: true,
    env: {
      DATABASE_URL: "postgres://test:test@127.0.0.1:1/test",
      RPC_URL: "http://127.0.0.1:1",
      CHAIN_ID: "31337",
      REGISTRY_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
      BATCH_CUSTODY_ADDRESS: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
      JWT_SECRET: "test-secret-that-is-at-least-32-characters",
      AUTH_DOMAIN: "localhost:5173",
      AUTH_URI: "http://localhost:5173",
      CORS_ORIGIN: "",
      TRUST_PROXY: "0",
      TZ: "UTC",
    },
    coverage: {
      provider: "v8",
      include: [
        "src/auth/**/*.js",
        "src/chain/**/*.js",
        "src/hashing/**/*.js",
        "src/shutdown.js",
        "src/redis.js",
        "src/services/admin.service.js",
        "src/services/attachmentCheck.service.js",
        "src/services/auth.service.js",
        "src/services/batch.service.js",
        "src/services/batchQuery.service.js",
        "src/services/drafts.js",
        "src/services/participant.service.js",
        "src/services/prepare.service.js",
        "src/services/receipt.service.js",
        "src/services/reconcile.service.js",
        "src/services/reconcilerStatus.js",
        "src/services/reservation.service.js",
        "src/services/reservationSweep.service.js",
        "src/services/roleProfile.js",
        "src/services/signup.service.js",
        "src/services/transaction.js",
        "src/services/transporter.service.js",
        "src/services/tx.service.js",
        "src/services/verification.service.js",
      ],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.js"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.js"],
          env: { DATABASE_URL: testDatabaseUrl },
          globalSetup: ["tests/integration/globalSetup.js"],
          setupFiles: ["tests/integration/setup.js"],
          fileParallelism: false,
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
      {
        test: {
          name: "e2e",
          include: ["tests/e2e/**/*.test.js"],
          env: { RPC_URL: process.env.RPC_URL ?? "http://127.0.0.1:8545" },
          globalSetup: ["tests/e2e/globalSetup.js"],
          fileParallelism: false,
          testTimeout: 180_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
