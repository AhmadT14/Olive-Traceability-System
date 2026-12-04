import { getApplications, getMyBatches } from "../../api";
import { FACILITIES } from "../facility/config";
import { batchesOfRole } from "../facility/roleBatches";
import { kindsOf } from "../pending/kinds";
import { useLoad } from "../../hooks/useLoad";
import { readPendingSave } from "../../wallet/useTxFlow";

const MINUTE = 60 * 1000;

// The numbers next to the sidebar links: { inbox, applications, pending }.
// They load again every minute and after each transaction. A failed request
// just shows no number.
export function useNavCounts(role) {
  const mine = useLoad(
    FACILITIES[role] ? ["me", "batches"] : null,
    getMyBatches,
    { refetchInterval: MINUTE },
  );
  const waiting = useLoad(
    role === "admin" ? ["admin", "applications"] : null,
    () => getApplications().then((r) => r.applications),
    { refetchInterval: MINUTE },
  );
  return {
    inbox: mine.data
      ? batchesOfRole(role, mine.data).awaitingMyConfirmation.length
      : 0,
    applications: (waiting.data || []).filter((a) => a.status === "pending")
      .length,
    pending: kindsOf(role).filter((k) => readPendingSave(k.key)).length,
  };
}
