import { config } from "../config.js";
import { isRevoked } from "./revocations.js";
import { verifyToken } from "./tokens.js";

const refusal = (status, error, code) => ({ refusal: { status, error, code } });

async function readSession(req) {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return refusal(401, "missing token", "MISSING_TOKEN");
  }

  let payload;
  try {
    payload = verifyToken(token, config.JWT_SECRET);
  } catch {
    return refusal(401, "invalid or expired token", "INVALID_TOKEN");
  }
  if (typeof payload.sid !== "string") {
    return refusal(401, "invalid or expired token", "INVALID_TOKEN");
  }

  let revoked;
  try {
    revoked = await isRevoked({
      sid: payload.sid,
      address: payload.address,
      authTime: payload.auth_time,
    });
  } catch (err) {
    console.error(`session store check failed: ${err.message}`);
    return refusal(
      503,
      "session store unavailable",
      "SESSION_STORE_UNAVAILABLE",
    );
  }
  if (revoked) {
    return refusal(401, "session signed out", "SESSION_SIGNED_OUT");
  }

  return {
    user: {
      address: payload.address,
      roles: payload.roles,
      exp: payload.exp,
      authTime: payload.auth_time,
      sessionId: payload.sid,
    },
    admin: payload.admin === true,
  };
}

// Express middleware that checks the bearer JWT and its session, then sets req.user.
export async function requireAuth(req, res, next) {
  const { user, refusal: refused } = await readSession(req);
  if (refused) {
    return res
      .status(refused.status)
      .json({ error: refused.error, code: refused.code });
  }
  req.user = user;
  next();
}

export async function hasParticipantSession(req) {
  if (!req.headers.authorization) return false;
  const { user, admin } = await readSession(req);
  if (!user) return false;
  return admin || (Array.isArray(user.roles) && user.roles.length > 0);
}
