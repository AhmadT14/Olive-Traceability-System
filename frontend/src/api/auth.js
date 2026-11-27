import { request } from "./client";
import { USE_MOCKS } from "./config";
import { nonceMock, loginMock, meMock, refreshMock } from "../mocks/auth";

export async function getNonce(address) {
  if (USE_MOCKS) return nonceMock(address);
  return request("/auth/nonce", { method: "POST", body: { address } });
}

export async function login(address, signature) {
  if (USE_MOCKS) return loginMock(address);
  return request("/auth/login", {
    method: "POST",
    body: { address, signature },
  });
}

// A new one-hour token with the roles read from the registry now, in the
// /auth/login shape. 401 "session too old; sign in again" after 24 hours.
export async function refreshToken() {
  if (USE_MOCKS) return refreshMock();
  return request("/auth/refresh", { method: "POST", auth: true });
}

// Ends this session on the server: its token, and every token refreshed from
// the same sign-in, get 401 "session signed out" from now on. 204, no body.
export async function logoutSession() {
  if (USE_MOCKS) return null;
  return request("/auth/logout", { method: "POST", auth: true });
}

export async function getMe() {
  if (USE_MOCKS) return meMock();
  return request("/auth/me", { auth: true });
}
