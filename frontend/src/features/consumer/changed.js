import { CHECK_TONES } from "./tones";

// True when one of these events has a saved record that no longer matches the
// blockchain. `integrity` maps transaction hashes to their check result.
export const hasChanged = (events, integrity) =>
  events.some(
    (e) =>
      e.details &&
      CHECK_TONES[integrity.get(e.txHash.toLowerCase())] === "danger",
  );
