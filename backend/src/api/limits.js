import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { AppError, serviceUnavailable } from "../errors.js";
import { sendError } from "./errorHandler.js";

const MINUTE_MS = 60_000;
const SKIPPED_PATHS = new Set(["/health", "/metrics"]);
const MAX_TOKEN_LENGTH = 4096;
const HCAPTCHA_VERIFY_URL = "https://api.hcaptcha.com/siteverify";
const HCAPTCHA_TIMEOUT_MS = 5_000;

const secondsUntil = (time) =>
  Math.max(1, Math.ceil((time.getTime() - Date.now()) / 1000));

export function apiRateLimit({ limit, windowMs = MINUTE_MS, client = null }) {
  return rateLimit({
    windowMs,
    limit,
    skip: (req) => SKIPPED_PATHS.has(req.path),
    passOnStoreError: true,
    ...(client
      ? {
          store: new RedisStore({
            sendCommand: (...args) => client.sendCommand(args),
            prefix: "rate-limit:api:",
          }),
        }
      : {}),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => {
      const resetTime = req.rateLimit?.resetTime;
      res.set(
        "Retry-After",
        String(resetTime ? secondsUntil(resetTime) : windowMs / 1000),
      );
      res.status(429).json({
        error: "too many requests; try again in a minute",
        code: "TOO_MANY_REQUESTS",
      });
    },
  });
}

async function verifyHcaptcha({ secret, token, ip }) {
  const response = await fetch(HCAPTCHA_VERIFY_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    signal: AbortSignal.timeout(HCAPTCHA_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`hCaptcha answered ${response.status}`);
  const body = await response.json();
  return body.success === true;
}

const batchIdsOf = (req) => {
  const ids =
    req.params.id !== undefined ? [req.params.id] : req.body?.batchIds;
  if (!Array.isArray(ids)) return [];
  return [
    ...new Set(
      ids
        .filter((id) => typeof id === "string")
        .map((id) => id.replace(/\s+/g, "").toUpperCase()),
    ),
  ];
};

const COUNT_LOOKUP = `
local fresh = {}
for i = 3, #ARGV do
  if redis.call("SISMEMBER", KEYS[1], ARGV[i]) == 0 then
    fresh[#fresh + 1] = ARGV[i]
  end
end
if #fresh == 0 then
  return 0
end
if redis.call("SCARD", KEYS[1]) + #fresh > tonumber(ARGV[1]) then
  return 1
end
redis.call("SADD", KEYS[1], unpack(fresh))
redis.call("EXPIRE", KEYS[1], ARGV[2], "NX")
return 0
`;

const captchaRequired = () =>
  new AppError(429, "complete the CAPTCHA to continue looking up batches", {
    code: "CAPTCHA_REQUIRED",
  });

export function lookupCaptcha({
  client,
  secret,
  freeLookups = 3,
  windowMs = MINUTE_MS,
  verify = verifyHcaptcha,
  skip = async () => false,
}) {
  const seconds = Math.ceil(windowMs / 1000);

  async function verifyOrFail(input) {
    try {
      return await verify(input);
    } catch (err) {
      throw serviceUnavailable(
        "CAPTCHA_UNAVAILABLE",
        "the CAPTCHA check is unavailable; try again shortly",
        err,
      );
    }
  }

  async function check(req) {
    const ip = req.ip;
    const passKey = `captcha:pass:${ip}`;
    const seenKey = `captcha:seen:${ip}`;
    const requiredKey = `captcha:required:${ip}`;

    if (await skip(req)) return null;
    if (await client.exists(passKey)) return null;

    const ids = batchIdsOf(req);
    const needed =
      ids.length === 0
        ? (await client.exists(requiredKey)) > 0
        : (await client.eval(COUNT_LOOKUP, {
            keys: [seenKey],
            arguments: [String(freeLookups), String(seconds), ...ids],
          })) === 1;
    if (!needed) return null;

    const token = req.get("x-captcha-token");
    const passed =
      typeof token === "string" &&
      token.length > 0 &&
      token.length <= MAX_TOKEN_LENGTH &&
      (await verifyOrFail({ secret, token, ip }));
    if (!passed) {
      await client.set(requiredKey, "1", { EX: seconds });
      return captchaRequired();
    }
    await client.set(passKey, "1", { EX: seconds });
    await client.del(requiredKey);
    if (ids.length > 0) {
      await client.sAdd(seenKey, ids);
      await client.expire(seenKey, seconds, "NX");
    }
    return null;
  }

  return async (req, res, next) => {
    let refusal;
    try {
      refusal = await check(req);
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err);
      console.error(`captcha check skipped: ${err?.message ?? err}`);
      return next();
    }
    if (refusal) return sendError(res, refusal);
    return next();
  };
}

export const LOOKUP_ROUTES = [
  ["get", "/batches/:id/chain"],
  ["get", "/batches/:id/history"],
  ["get", "/batches/:id/verify"],
  ["post", "/batches/verify"],
  ["get", "/participants/:address/profile"],
];
