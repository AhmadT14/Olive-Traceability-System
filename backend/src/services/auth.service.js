import { verifyMessage } from "ethers";
import jwt from "jsonwebtoken";
import { buildMessage, consumeNonce, createNonce } from "../auth/nonces.js";
import { revokeSession, revokeWallet } from "../auth/revocations.js";
import { canRefresh, signToken } from "../auth/tokens.js";
import { config } from "../config.js";
import {
  AppError,
  forbidden,
  internalError,
  serviceUnavailable,
  unauthorized,
  unprocessable,
} from "../errors.js";
import {
  loginBodySchema,
  nonceBodySchema,
} from "../validation/auth.schemas.js";
import { getRegistryOwner, hasAdminRole } from "../chain/reader.js";
import { readRoles } from "./participant.service.js";
import { sameAddress } from "../chain/addresses.js";
import { parseWalletAddress } from "../validation/parse.js";

// Runs a session store call and turns its failure into a 503.
function sessionStore(work) {
  return work().catch((err) => {
    throw serviceUnavailable(
      "SESSION_STORE_UNAVAILABLE",
      "session store unavailable",
      err,
    );
  });
}

// JWT `exp` is in seconds since the epoch; the API reports ISO timestamps.
const expiryOf = (exp) => new Date(exp * 1000).toISOString();

// Builds the sign-in message for an address and nonce.
const signInMessage = (address, { nonce, issuedAt, expiresAt }) =>
  buildMessage({
    domain: config.AUTH_DOMAIN,
    uri: config.AUTH_URI,
    address,
    chainId: config.CHAIN_ID,
    nonce,
    issuedAt,
    expiresAt,
  });

// Validates a login body, naming the field at fault.
function parseLoginBody(body) {
  const parsed = loginBodySchema.safeParse(body ?? {});
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path?.[0];
    throw unprocessable(
      field === "signature" ? "MISSING_SIGNATURE" : "INVALID_ADDRESS",
      field === "signature" ? "missing signature" : "invalid address",
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

// Validates a nonce request body.
function parseNonceBody(body) {
  const parsed = nonceBodySchema.safeParse(body ?? {});
  if (!parsed.success) {
    throw unprocessable(
      "INVALID_ADDRESS",
      "invalid address",
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

// Checks a signed nonce and issues a session token with the wallet's roles.
export async function login(body) {
  const { address, signature } = parseLoginBody(body);

  const entry = await sessionStore(() => consumeNonce(address));
  if (!entry) throw unauthorized("NONCE_EXPIRED", "nonce missing or expired");

  let signer;
  try {
    signer = verifyMessage(signInMessage(address, entry), signature);
  } catch {
    throw unauthorized("INVALID_SIGNATURE", "invalid signature");
  }
  if (!sameAddress(signer, address)) {
    throw unauthorized(
      "SIGNATURE_MISMATCH",
      "signature does not match address",
    );
  }

  return issueSession(address, await readChainAccess(address));
}

// Reads a wallet's roles and admin flag from the chain.
async function readChainAccess(address) {
  try {
    const [roles, isAdmin, owner] = await Promise.all([
      readRoles(address),
      hasAdminRole(address),
      getRegistryOwner(),
    ]);
    return { roles, isAdmin, isOwner: sameAddress(address, owner) };
  } catch (err) {
    throw serviceUnavailable("CHAIN_UNAVAILABLE", "chain unavailable", err);
  }
}

// Signs a token and returns the session the API reports.
function issueSession(
  address,
  { roles, isAdmin, isOwner },
  authTime,
  sessionId,
) {
  const claims = { address, roles, ...(isAdmin && { admin: true }) };
  const token = signToken(claims, config.JWT_SECRET, {
    authTime,
    sessionId,
  });
  return {
    address,
    roles,
    isAdmin,
    isOwner,
    expiresAt: expiryOf(jwt.decode(token).exp),
    token,
  };
}

// Issues a fresh token for a session that is not too old.
export async function refreshSession(user) {
  if (!canRefresh(user.authTime)) {
    throw unauthorized("SESSION_TOO_OLD", "session too old; sign in again");
  }
  return issueSession(
    user.address,
    await readChainAccess(user.address),
    user.authTime,
    user.sessionId,
  );
}

// Signs out the caller's session.
export async function logout(user) {
  await sessionStore(() => revokeSession(user.sessionId, user.authTime));
}

// Lets an admin sign out every session of a wallet.
export async function signOutWallet(user, rawAddress) {
  const address = parseWalletAddress(rawAddress);
  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("NOT_ADMIN", "caller is not a registry admin");
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("admin check failed", err);
  }
  await sessionStore(() => revokeWallet(address));
  console.info(`admin ${user.address} signed out ${address}`);
}

// Issues a nonce and the message the wallet must sign to log in.
export async function createLoginNonce(body) {
  const { address } = parseNonceBody(body);

  const entry = await sessionStore(() => createNonce(address));
  return {
    address,
    nonce: entry.nonce,
    message: signInMessage(address, entry),
  };
}

// Who the bearer token belongs to. The admin flag is read from the registry
// each time, so it follows an admin handover without needing a new login.
export async function getSession(user) {
  const { roles, isAdmin, isOwner } = await readChainAccess(user.address);
  return {
    address: user.address,
    roles,
    isAdmin,
    isOwner,
    expiresAt: expiryOf(user.exp),
  };
}
