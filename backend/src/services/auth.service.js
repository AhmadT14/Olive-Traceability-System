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
import { hasAdminRole } from "../chain/reader.js";
import { readRoles } from "./participant.service.js";
import { sameAddress } from "../chain/addresses.js";
import { parseWalletAddress } from "../validation/parse.js";

function sessionStore(work) {
  return work().catch((err) => {
    throw serviceUnavailable("session store unavailable", err);
  });
}

// JWT `exp` is in seconds since the epoch; the API reports ISO timestamps.
const expiryOf = (exp) => new Date(exp * 1000).toISOString();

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

function parseLoginBody(body) {
  const parsed = loginBodySchema.safeParse(body ?? {});
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path?.[0];
    throw unprocessable(
      field === "signature" ? "missing signature" : "invalid address",
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

function parseNonceBody(body) {
  const parsed = nonceBodySchema.safeParse(body ?? {});
  if (!parsed.success) {
    throw unprocessable("invalid address", parsed.error.flatten());
  }
  return parsed.data;
}

export async function login(body) {
  const { address, signature } = parseLoginBody(body);

  const entry = await sessionStore(() => consumeNonce(address));
  if (!entry) throw unauthorized("nonce missing or expired");

  let signer;
  try {
    signer = verifyMessage(signInMessage(address, entry), signature);
  } catch {
    throw unauthorized("invalid signature");
  }
  if (!sameAddress(signer, address)) {
    throw unauthorized("signature does not match address");
  }

  return issueSession(address, await readChainAccess(address));
}

async function readChainAccess(address) {
  try {
    const [roles, isAdmin] = await Promise.all([
      readRoles(address),
      hasAdminRole(address),
    ]);
    return { roles, isAdmin };
  } catch (err) {
    throw serviceUnavailable("chain unavailable", err);
  }
}

function issueSession(address, { roles, isAdmin }, authTime, sessionId) {
  const token = signToken({ address, roles }, config.JWT_SECRET, {
    authTime,
    sessionId,
  });
  return {
    address,
    roles,
    isAdmin,
    expiresAt: expiryOf(jwt.decode(token).exp),
    token,
  };
}

export async function refreshSession(user) {
  if (!canRefresh(user.authTime)) {
    throw unauthorized("session too old; sign in again");
  }
  return issueSession(
    user.address,
    await readChainAccess(user.address),
    user.authTime,
    user.sessionId,
  );
}

export async function logout(user) {
  await sessionStore(() => revokeSession(user.sessionId, user.authTime));
}

export async function signOutWallet(user, rawAddress) {
  const address = parseWalletAddress(rawAddress);
  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("caller is not a registry admin");
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("admin check failed", err);
  }
  await sessionStore(() => revokeWallet(address));
  console.info(`admin ${user.address} signed out ${address}`);
}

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
  const { roles, isAdmin } = await readChainAccess(user.address);
  return {
    address: user.address,
    roles,
    isAdmin,
    expiresAt: expiryOf(user.exp),
  };
}
