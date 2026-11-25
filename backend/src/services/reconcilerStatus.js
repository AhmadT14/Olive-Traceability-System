import {
  reconcilerDrafts,
  reconcilerFreedReservations,
  reconcilerLastSuccess,
  reconcilerRuns,
} from "../metrics.js";

const STALE_AFTER_INTERVALS = 3;

function countDrafts(counts) {
  for (const [outcome, count] of Object.entries(counts ?? {})) {
    if (count > 0) reconcilerDrafts.inc({ outcome }, count);
  }
}

export function createReconcilerStatus(now = Date.now) {
  const state = {
    enabled: false,
    intervalMs: 0,
    startedAt: null,
    lastRunAt: null,
    lastSuccessAt: null,
    lastError: null,
  };

  return {
    start(intervalMs) {
      state.enabled = true;
      state.intervalMs = intervalMs;
      state.startedAt = now();
    },

    succeeded(counts) {
      const at = now();
      state.lastRunAt = at;
      state.lastSuccessAt = at;
      state.lastError = null;
      reconcilerRuns.inc({ result: "ok" });
      reconcilerLastSuccess.set(at / 1000);
      countDrafts(counts);
    },

    freed(count) {
      reconcilerFreedReservations.inc(count);
    },

    failed(err, counts) {
      state.lastRunAt = now();
      state.lastError = err?.message ?? String(err);
      reconcilerRuns.inc({ result: "failed" });
      countDrafts(counts);
    },

    health() {
      const iso = (ms) => (ms === null ? null : new Date(ms).toISOString());
      const view = {
        enabled: state.enabled,
        lastRunAt: iso(state.lastRunAt),
        lastSuccessAt: iso(state.lastSuccessAt),
        lastError: state.lastError,
      };
      if (!state.enabled) return { ok: true, ...view };
      const since = state.lastSuccessAt ?? state.startedAt;
      const ok = now() - since <= STALE_AFTER_INTERVALS * state.intervalMs;
      return { ok, ...view };
    },
  };
}

export const reconcilerStatus = createReconcilerStatus();
