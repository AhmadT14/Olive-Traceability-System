import { getParticipantProfile } from "../api";
import { isZeroAddress } from "../utils/format";
import { useLoad } from "./useLoad";

// Public profile of a wallet ({ name, location, roles }), or null data when
// it has none. Loaded once per wallet; lib/queryClient loads it again after a
// change.
export function useParticipant(address) {
  const key = isZeroAddress(address) ? null : address.toLowerCase();
  return useLoad(
    key && ["participant", key],
    () => getParticipantProfile(key),
    { staleTime: Infinity },
  );
}
