import { config } from "../config.js";
import { isRevoked } from "./revocations.js";
import { verifyToken } from "./tokens.js";

// Express middleware that checks the bearer JWT and its session, then sets req.user.
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res
      .status(401)
      .json({ error: "missing token", code: "MISSING_TOKEN" });
  }

  let payload;
  try {
    payload = verifyToken(token, config.JWT_SECRET);
  } catch {
    return res
      .status(401)
      .json({ error: "invalid or expired token", code: "INVALID_TOKEN" });
  }
  if (typeof payload.sid !== "string") {
    return res
      .status(401)
      .json({ error: "invalid or expired token", code: "INVALID_TOKEN" });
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
    return res.status(503).json({
      error: "session store unavailable",
      code: "SESSION_STORE_UNAVAILABLE",
    });
  }
  if (revoked) {
    return res
      .status(401)
      .json({ error: "session signed out", code: "SESSION_SIGNED_OUT" });
  }

  req.user = {
    address: payload.address,
    roles: payload.roles,
    exp: payload.exp,
    authTime: payload.auth_time,
    sessionId: payload.sid,
  };
  next();
}
