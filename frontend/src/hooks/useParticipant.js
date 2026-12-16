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

// The signed-in wallet's own profile. A wallet that is only an admin has
// none, so it is not asked for (the backend would answer 404).
export function useMyProfile(session) {
  const onlyAdmin = session.roles.every((role) => role === "admin");
  return useParticipant(onlyAdmin ? null : session.address);
}
