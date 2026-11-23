import { randomUUID } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { serviceUnavailable } from "../errors.js";
import { sendError } from "./errorHandler.js";

const REQUEST_ID = /^[\w-]{1,64}$/;

export function requestId(req, res, next) {
  const incoming = req.get("x-request-id");
  req.id = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
  res.set("X-Request-Id", req.id);
  next();
}

function redisStore(client, name) {
  const store = new RedisStore({
    sendCommand: (...args) => client.sendCommand(args),
    prefix: `rate-limit:${name}:`,
  });
  store.incrementScriptSha.catch(() => {});
  store.getScriptSha.catch(() => {});
  return store;
}

export function authRateLimit({
  limit = 20,
  windowMs = 60_000,
  name = "auth",
  client = null,
} = {}) {
  const limiter = rateLimit({
    windowMs,
    limit,
    ...(client ? { store: redisStore(client, name) } : {}),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) =>
      res
        .status(429)
        .json({ error: "too many requests; try again in a minute" }),
  });
  return (req, res, next) =>
    limiter(req, res, (err) => {
      if (!err) return next();
      sendError(res, serviceUnavailable("session store unavailable", err));
    });
}
