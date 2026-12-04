import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getNonce,
  getMe,
  logoutSession,
  login as loginRequest,
  readableError,
  refreshToken,
  getToken,
  setToken,
  TOKEN_KEY,
  setUnauthorizedHandler,
} from "../api";
import { useWallet } from "../wallet/useWallet";
import { useToast } from "../components/Toast/useToast";
import { queryClient } from "../lib/queryClient";
import { AuthContext } from "./context";

const SESSION_KEY = "olive_session";

// Tokens last one hour. A new one is asked for this long before expiry; the
// backend gives new tokens until 24 hours after the MetaMask sign-in.
const REFRESH_EARLY_MS = 2 * 60 * 1000;
// Roles are checked again when the tab is shown, at most this often.
const ROLE_CHECK_MS = 60 * 1000;

const sameRoles = (a, b) => [...a].sort().join() === [...b].sort().join();

function saveSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable */
  }
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (Date.now() > session.expiresAt) {
      setToken(null);
      saveSession(null);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

// Accepts "FARMER", "farmer" or "FARMER_ROLE" and returns "farmer".
function normalizeRole(role) {
  return String(role)
    .toLowerCase()
    .replace(/_role$/, "");
}

// Login and /auth/me give the participant roles plus an isAdmin flag.
function buildRoles(apiRoles, isAdmin) {
  const roles = (apiRoles || []).map(normalizeRole);
  if (isAdmin && !roles.includes("admin")) roles.push("admin");
  return roles;
}

// expiresAt from the API is an ISO timestamp; the session keeps milliseconds.
function expiryMs(expiresAt) {
  return Date.parse(expiresAt) || Date.now();
}

export function AuthProvider({ children }) {
  const wallet = useWallet();
  const { onAccountChange } = wallet;
  const toast = useToast();
  const [session, setSession] = useState(loadSession);
  const [loggingIn, setLoggingIn] = useState(false);
  const [error, setError] = useState("");
  const sessionRef = useRef(session);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const logout = useCallback(
    (message) => {
      setToken(null);
      saveSession(null);
      sessionRef.current = null;
      setSession(null);
      // The next user must not see this one's answers.
      queryClient.clear();
      if (typeof message === "string" && message)
        toast.show(message, "warning");
    },
    [toast],
  );

  // The session is shared by every tab: follow sign in and sign out done in
  // another tab. Checked on storage changes and again when the tab is shown.
  useEffect(() => {
    function sync() {
      const next = getToken() ? loadSession() : null;
      const prev = sessionRef.current;
      if (!next && prev) {
        sessionRef.current = null;
        setSession(null);
        queryClient.clear();
      } else if (next && JSON.stringify(next) !== JSON.stringify(prev)) {
        sessionRef.current = next;
        setSession(next);
      }
    }
    function onStorage(event) {
      if (
        event.key === null ||
        event.key === SESSION_KEY ||
        event.key === TOKEN_KEY
      )
        sync();
    }
    function onVisible() {
      if (document.visibilityState === "visible") sync();
    }
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Puts a /auth/refresh answer into the session. The active role stays when
  // the wallet still holds it.
  const applyRefresh = useCallback((res) => {
    const prev = sessionRef.current;
    if (!prev) return;
    const roles = buildRoles(res.roles, res.isAdmin);
    const expiresAt = expiryMs(res.expiresAt);
    setToken(res.token);
    const next = {
      ...prev,
      roles,
      activeRole: roles.includes(prev.activeRole)
        ? prev.activeRole
        : roles[0] || null,
      expiresAt,
      // Near the 24 hour limit a new token no longer lasts longer.
      atLimit: expiresAt <= prev.expiresAt,
    };
    saveSession(next);
    sessionRef.current = next;
    setSession(next);
  }, []);

  // A new token with today's roles. False if it failed; a 401 (session too
  // old or signed out) ends the session through the 401 handler.
  const refreshSession = useCallback(async () => {
    if (!sessionRef.current) return false;
    try {
      applyRefresh(await refreshToken());
      return true;
    } catch {
      return false;
    }
  }, [applyRefresh]);

  // The sign out button: ends the session on the server too. The request
  // reads the token before logout() clears it, and its answer is not awaited.
  const signOut = useCallback(() => {
    logoutSession().catch(() => {});
    logout();
  }, [logout]);

  // Any 401 from the API ends the session (only if one exists).
  useEffect(() => {
    setUnauthorizedHandler((reason) => {
      if (!sessionRef.current) return;
      logout(
        reason === "session signed out"
          ? "You were signed out. Sign in again."
          : "Your session expired. Sign in again.",
      );
    });
  }, [logout]);

  // /auth/me reads the roles live from the registry. When they changed (the
  // admin granted or revoked one), get a token that carries the new roles.
  // A 401 ends the session through the handler above.
  const lastRoleCheck = useRef(0);
  const checkRoles = useCallback(async () => {
    if (!sessionRef.current) return;
    lastRoleCheck.current = Date.now();
    let me;
    try {
      me = await getMe();
    } catch {
      return;
    }
    const prev = sessionRef.current;
    if (!prev) return;
    if (!sameRoles(buildRoles(me.roles, me.isAdmin), prev.roles)) {
      await refreshSession();
    }
  }, [refreshSession]);

  // On page load, and when the tab is shown again.
  useEffect(() => {
    checkRoles();
    function onVisible() {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastRoleCheck.current > ROLE_CHECK_MS
      )
        checkRoles();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [checkRoles]);

  // Renew the token shortly before it expires; log out if that fails.
  useEffect(() => {
    if (!session) return undefined;
    const left = session.expiresAt - Date.now();
    const renew = session.atLimit
      ? null
      : setTimeout(
          () => refreshSession(),
          Math.max(left - REFRESH_EARLY_MS, 0),
        );
    const end = setTimeout(
      () => logout("Your session expired. Sign in again."),
      Math.max(left, 0),
    );
    return () => {
      clearTimeout(renew);
      clearTimeout(end);
    };
  }, [session, logout, refreshSession]);

  // Log out only when MetaMask reports a different account. A wallet
  // disconnected from the site reports no account, and the session is kept.
  useEffect(
    () =>
      onAccountChange((account) => {
        const current = sessionRef.current;
        if (current && account && account.toLowerCase() !== current.address) {
          logout("The wallet account changed. Sign in again.");
        }
      }),
    [onAccountChange, logout],
  );

  const login = useCallback(async () => {
    setError("");
    setLoggingIn(true);
    try {
      const address =
        wallet.account && !wallet.wrongChain
          ? wallet.account
          : await wallet.connect();
      if (!address) return false;

      const { message } = await getNonce(address);
      const signer = await wallet.getSigner();
      const signature = await signer.signMessage(message);
      const res = await loginRequest(address, signature);

      const roles = buildRoles(res.roles, res.isAdmin);

      setToken(res.token);
      const next = {
        address: address.toLowerCase(),
        roles,
        activeRole: roles[0] || null,
        expiresAt: expiryMs(res.expiresAt),
      };
      saveSession(next);
      sessionRef.current = next;
      setSession(next);
      return true;
    } catch (err) {
      const rejected =
        err && (err.code === 4001 || err.code === "ACTION_REJECTED");
      setError(
        rejected
          ? "You rejected the signature request."
          : readableError(err).message,
      );
      return false;
    } finally {
      setLoggingIn(false);
    }
  }, [wallet]);

  const switchRole = useCallback((role) => {
    setSession((prev) => {
      if (!prev || !prev.roles.includes(role)) return prev;
      const next = { ...prev, activeRole: role };
      saveSession(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      session,
      loggingIn,
      error,
      login,
      logout,
      signOut,
      refreshSession,
      switchRole,
    }),
    [
      session,
      loggingIn,
      error,
      login,
      logout,
      signOut,
      refreshSession,
      switchRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
