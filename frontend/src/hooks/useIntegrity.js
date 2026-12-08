import { verifyBatches } from "../api";
import { useLoad } from "./useLoad";

// The check of several batches against the blockchain, for a list: a Map of
// batch ID to "verified", "mismatch", "incomplete" or "not_found". Empty
// until it arrives; a batch can be missing when the check failed.
export function useIntegrity(batchIds) {
  const load = useLoad(
    batchIds.length ? ["integrity", batchIds] : null,
    () => verifyBatches(batchIds),
    { staleTime: 60 * 1000 },
  );
  const map = new Map(
    (load.data || []).map((r) => [r.batchId, r.integrityStatus]),
  );
  return { ...load, map };
}
