import { withTimeout } from "./startup.js";

const TIMEOUT_MS = 2_000;

// Reads the latest block to report chain health, block time and latency.
export async function checkChainHealth(
  provider,
  { timeoutMs = TIMEOUT_MS, now = () => performance.now() } = {},
) {
  const started = now();
  try {
    const block = await withTimeout(
      provider.send("eth_getBlockByNumber", ["latest", false]),
      timeoutMs,
    );
    return {
      ok: true,
      blockNumber: Number(block.number),
      blockTime: new Date(Number(block.timestamp) * 1000).toISOString(),
      latencyMs: Math.round(now() - started),
    };
  } catch (err) {
    return {
      ok: false,
      error: err.shortMessage ?? err.message,
      latencyMs: Math.round(now() - started),
    };
  }
}
