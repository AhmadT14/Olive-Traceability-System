const SIGNALS = ["SIGTERM", "SIGINT"];

// Creates a one-time shutdown that runs each step, forcing exit after a timeout.
function createShutdown({
  steps,
  timeoutMs,
  exit = (code) => process.exit(code),
  log = console,
}) {
  let started = false;
  return async (signal) => {
    if (started) return;
    started = true;
    log.log(`${signal} received, shutting down`);
    const timer = setTimeout(() => {
      log.error(`shutdown took longer than ${timeoutMs} ms, forcing exit`);
      exit(1);
    }, timeoutMs);
    timer.unref?.();
    let code = 0;
    for (const { name, run } of steps) {
      try {
        await run();
      } catch (err) {
        code = 1;
        log.error(`shutdown step "${name}" failed:`, err);
      }
    }
    clearTimeout(timer);
    exit(code);
  };
}

// Runs the shutdown on SIGTERM or SIGINT.
export function shutdownOnSignals(options, target = process) {
  const shutdown = createShutdown(options);
  for (const signal of SIGNALS) target.once(signal, shutdown);
  return shutdown;
}
