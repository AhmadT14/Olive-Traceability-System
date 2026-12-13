import "dotenv/config";
import { z } from "zod";
import { parseCorsOrigins } from "./api/cors.js";

const address = z.string().regex(/^0x[0-9a-fA-F]{40}$/, "must be a 0x address");

const schema = z.object({
  DATABASE_URL: z.string().url(),
  RPC_URL: z.string().url(),
  CHAIN_ID: z.coerce.number().int(),
  REGISTRY_ADDRESS: address,
  BATCH_CUSTODY_ADDRESS: address,
  DEPLOY_BLOCK: z.coerce.number().int().default(0),
  LOG_BLOCK_RANGE: z.coerce.number().int().positive().default(10_000),
  PORT: z.coerce.number().int().default(3000),
  JWT_SECRET: z.string().min(32),
  AUTH_DOMAIN: z.string().min(1).default("localhost:5173"),
  AUTH_URI: z.string().default("http://localhost:5173"),
  CORS_ORIGIN: z.string().optional().transform(parseCorsOrigins),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  REDIS_URL: z.string().url().optional(),
  RECONCILE_INTERVAL_MS: z.coerce.number().int().min(0).default(30_000),
  PENDING_SAVE_MAX_AGE_HOURS: z.coerce.number().positive().default(24),
  API_RATE_LIMIT: z.coerce.number().int().min(0).default(300),
  HCAPTCHA_SECRET: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  CAPTCHA_FREE_LOOKUPS: z.coerce.number().int().min(1).default(3),
});

export const config = schema.parse(process.env);
