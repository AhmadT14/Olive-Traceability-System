import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

const TOKEN_ALGORITHM = "HS256";
export const TOKEN_ISSUER = "olive-traceability";
export const TOKEN_AUDIENCE = "olive-traceability-api";
const TOKEN_TTL_SECONDS = 60 * 60;
export const SESSION_MAX_SECONDS = 24 * 60 * 60;

// Returns the current time in whole seconds.
export const nowInSeconds = () => Math.floor(Date.now() / 1000);

// Signs a JWT capped at one hour and at the session's maximum length.
export function signToken(
  claims,
  secret,
  { authTime, sessionId, now = nowInSeconds() } = {},
) {
  const auth_time = authTime ?? now;
  return jwt.sign(
    {
      ...claims,
      auth_time,
      sid: sessionId ?? randomUUID(),
      iat: now,
      exp: Math.min(now + TOKEN_TTL_SECONDS, auth_time + SESSION_MAX_SECONDS),
    },
    secret,
    {
      algorithm: TOKEN_ALGORITHM,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    },
  );
}

// Verifies a JWT's signature, algorithm, issuer and audience.
export function verifyToken(token, secret) {
  return jwt.verify(token, secret, {
    algorithms: [TOKEN_ALGORITHM],
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

// Tells whether a session is still young enough to refresh.
export function canRefresh(authTime, now = nowInSeconds()) {
  return Number.isInteger(authTime) && now < authTime + SESSION_MAX_SECONDS;
}
