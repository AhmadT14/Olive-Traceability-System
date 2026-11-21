import { getReservedJobId } from "../../../api";
import ReleaseReservation from "../ReleaseReservation";
import { listerPendingKind, listerReleaseKey } from "../paths";

// The farmer or facility that listed a batch releases its reservation.
export default function ListerRelease({ role, back }) {
  return (
    <ReleaseReservation
      mode="lister"
      flowKey={listerReleaseKey(role)}
      pendingKind={listerPendingKind(role)}
      findJobId={getReservedJobId}
      back={back}
    />
  );
}
