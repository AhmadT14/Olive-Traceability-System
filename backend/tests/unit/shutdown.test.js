import { test } from "vitest";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { shutdownOnSignals } from "../../src/shutdown.js";

function setup({ steps, timeoutMs = 1_000 }) {
  const target = new EventEmitter();
  const errors = [];
  let exited;
  const exitCode = new Promise((resolve) => {
    exited = resolve;
  });
  const shutdown = shutdownOnSignals(
    {
      steps,
      timeoutMs,
      exit: (code) => exited(code),
      log: { log: () => {}, error: (...args) => errors.push(args) },
    },
    target,
  );
  return { target, errors, exitCode, shutdown };
}

const step = (name, calls, run = async () => {}) => ({
  name,
  run: async () => {
    calls.push(name);
    await run();
  },
});

test("a signal runs every step in order and exits with 0", async () => {
  const calls = [];
  const { target, exitCode, errors } = setup({
    steps: [step("a", calls), step("b", calls), step("c", calls)],
  });
  target.emit("SIGTERM", "SIGTERM");
  assert.equal(await exitCode, 0);
  assert.deepEqual(calls, ["a", "b", "c"]);
  assert.deepEqual(errors, []);
});

test("a failing step is logged, later steps still run and the exit code is 1", async () => {
  const calls = [];
  const { target, exitCode, errors } = setup({
    steps: [
      step("a", calls, async () => {
        throw new Error("boom");
      }),
      step("b", calls),
    ],
  });
  target.emit("SIGINT", "SIGINT");
  assert.equal(await exitCode, 1);
  assert.deepEqual(calls, ["a", "b"]);
  assert.equal(errors.length, 1);
  assert.match(errors[0][0], /"a" failed/);
});

test("a second signal does not run the steps again", async () => {
  const calls = [];
  const { target, exitCode } = setup({ steps: [step("a", calls)] });
  target.emit("SIGTERM", "SIGTERM");
  target.emit("SIGINT", "SIGINT");
  target.emit("SIGTERM", "SIGTERM");
  await exitCode;
  assert.deepEqual(calls, ["a"]);
});

test("a step that hangs past the timeout forces exit 1", async () => {
  const calls = [];
  const { target, exitCode, errors } = setup({
    timeoutMs: 20,
    steps: [step("hang", calls, () => new Promise(() => {})), step("b", calls)],
  });
  target.emit("SIGTERM", "SIGTERM");
  assert.equal(await exitCode, 1);
  assert.deepEqual(calls, ["hang"]);
  assert.match(errors[0][0], /longer than 20 ms/);
});
