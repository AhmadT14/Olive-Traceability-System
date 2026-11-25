import { Counter, Gauge, Histogram, Registry } from "prom-client";

export const registry = new Registry();

export const chainRpcDuration = new Histogram({
  name: "chain_rpc_duration_seconds",
  help: "Time until the chain RPC answered, by JSON-RPC method.",
  labelNames: ["method"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [registry],
});

export const chainRpcErrors = new Counter({
  name: "chain_rpc_errors_total",
  help: "Chain RPC requests that failed or returned an error, by JSON-RPC method.",
  labelNames: ["method"],
  registers: [registry],
});

export const reconcilerRuns = new Counter({
  name: "reconciler_runs_total",
  help: "Reconciler runs, by result.",
  labelNames: ["result"],
  registers: [registry],
});

export const reconcilerLastSuccess = new Gauge({
  name: "reconciler_last_success_timestamp_seconds",
  help: "Time of the reconciler's last successful run.",
  registers: [registry],
});

export const reconcilerDrafts = new Counter({
  name: "reconciler_drafts_total",
  help: "Drafts handled by the reconciler, by outcome.",
  labelNames: ["outcome"],
  registers: [registry],
});

export const reconcilerFreedReservations = new Counter({
  name: "reconciler_freed_reservations_total",
  help: "Reserved jobs the reconciler put back on the job board.",
  registers: [registry],
});

export const httpRequests = new Counter({
  name: "http_requests_total",
  help: "HTTP requests answered, by method, route pattern and status.",
  labelNames: ["method", "route", "status"],
  registers: [registry],
});

export const httpRequestDuration = new Histogram({
  name: "http_request_duration_seconds",
  help: "Time to answer an HTTP request, by method, route pattern and status.",
  labelNames: ["method", "route", "status"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [registry],
});
