import { config } from "../config.js";
import { isRevoked } from "./revocations.js";
import { verifyToken } from "./tokens.js";

// Express middleware that checks the bearer JWT and its session, then sets req.user.
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "missing token" });
  }

  let payload;
  try {
    payload = verifyToken(token, config.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "invalid or expired token" });
  }
  if (typeof payload.sid !== "string") {
    return res.status(401).json({ error: "invalid or expired token" });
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
    return res.status(503).json({ error: "session store unavailable" });
  }
  if (revoked) {
    return res.status(401).json({ error: "session signed out" });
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
