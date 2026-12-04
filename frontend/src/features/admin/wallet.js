import { getParticipantProfile, getParticipantRoles } from "../../api";
import { useLoad } from "../../hooks/useLoad";

export const isAddress = (text) => /^0x[0-9a-fA-F]{40}$/.test(text);

// The roles a wallet holds on the blockchain now and its public profile, once
// `address` is a whole address.
export function useWalletLookup(address) {
  const key = isAddress(address) ? address.toLowerCase() : null;
  const roles = useLoad(key && ["participant-roles", key], () =>
    getParticipantRoles(address),
  );
  const profile = useLoad(key && ["participant", key], () =>
    getParticipantProfile(address),
  );
  return {
    ready: Boolean(key && roles.data && !profile.loading),
    loading: Boolean(key) && (roles.loading || profile.loading),
    error: roles.error,
    reload: roles.reload,
    roles: (roles.data && roles.data.roles) || [],
    profile: profile.data,
  };
}
