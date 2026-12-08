import {
  reconcilerDrafts,
  reconcilerFreedReservations,
  reconcilerLastSuccess,
  reconcilerRuns,
} from "../metrics.js";

const STALE_AFTER_INTERVALS = 3;

// Adds each draft outcome count to the metrics.
function countDrafts(counts) {
  for (const [outcome, count] of Object.entries(counts ?? {})) {
    if (count > 0) reconcilerDrafts.inc({ outcome }, count);
  }
}

// Creates the tracker of reconciler runs used for health and metrics.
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
    // Marks the reconciler as running at the given interval.
    start(intervalMs) {
      state.enabled = true;
      state.intervalMs = intervalMs;
      state.startedAt = now();
    },

    // Records a successful run and its draft counts.
    succeeded(counts) {
      const at = now();
      state.lastRunAt = at;
      state.lastSuccessAt = at;
      state.lastError = null;
      reconcilerRuns.inc({ result: "ok" });
      reconcilerLastSuccess.set(at / 1000);
      countDrafts(counts);
    },

    // Records reservations freed by the sweep.
    freed(count) {
      reconcilerFreedReservations.inc(count);
    },

    // Records a failed run, its error and its draft counts.
    failed(err, counts) {
      state.lastRunAt = now();
      state.lastError = err?.message ?? String(err);
      reconcilerRuns.inc({ result: "failed" });
      countDrafts(counts);
    },

    // Reports the reconciler's state, unhealthy if it has not succeeded for three intervals.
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
