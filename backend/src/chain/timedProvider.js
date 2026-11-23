import { JsonRpcProvider } from "ethers";
import { chainRpcDuration, chainRpcErrors } from "../metrics.js";

export async function timeRpc(payload, send, now = () => performance.now()) {
  const items = [payload].flat();
  const methodById = new Map(items.map((item) => [item.id, item.method]));
  const started = now();
  let results;
  try {
    results = await send(payload);
  } catch (err) {
    items.forEach(({ method }) => chainRpcErrors.inc({ method }));
    throw err;
  }
  const seconds = (now() - started) / 1000;
  items.forEach(({ method }) => chainRpcDuration.observe({ method }, seconds));
  for (const result of [results].flat()) {
    if (result?.error) {
      chainRpcErrors.inc({ method: methodById.get(result.id) ?? "unknown" });
    }
  }
  return results;
}

export class TimedJsonRpcProvider extends JsonRpcProvider {
  _send(payload) {
    return timeRpc(payload, (sent) => super._send(sent));
  }
}
