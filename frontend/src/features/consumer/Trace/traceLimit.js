import { useState } from "react";

// More than LIMIT batch lookups on /trace within WINDOW asks for a CAPTCHA
// first (decided 2026-12-13). The times are kept in localStorage, so every
// tab counts. This only stops people using the site: the backend still has
// to count requests and check the CAPTCHA token (BACKEND_REQUESTS.md).
const KEY = "olive_trace_times";
const LIMIT = 3;
const WINDOW = 60 * 1000;

function recent(now) {
  try {
    const times = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(times) ? times.filter((t) => now - t < WINDOW) : [];
  } catch {
    return [];
  }
}

function save(times) {
  try {
    localStorage.setItem(KEY, JSON.stringify(times));
  } catch {
    /* storage unavailable: no limit */
  }
}

// React runs a state initializer twice in development; one lookup must count
// once.
let last = { batchId: null, at: 0 };

function countLookup(batchId) {
  const now = Date.now();
  if (last.batchId === batchId && now - last.at < 1000) return false;
  const times = recent(now);
  if (times.length >= LIMIT) return true;
  save([...times, now]);
  last = { batchId, at: now };
  return false;
}

// { needed, pass } for the lookup of `batchId`. `pass` is called after the
// CAPTCHA: the count starts again from this lookup.
export function useTraceGate(batchId) {
  const [state, setState] = useState(() => ({
    batchId,
    needed: countLookup(batchId),
  }));
  if (state.batchId !== batchId) {
    setState({ batchId, needed: countLookup(batchId) });
  }
  const pass = () => {
    const now = Date.now();
    save([now]);
    last = { batchId, at: now };
    setState({ batchId, needed: false });
  };
  return { needed: state.batchId === batchId && state.needed, pass };
}
