import ReleaseReservation from "../ReleaseReservation";
import { ROLE_LABELS } from "../../../auth/roles";
import { listerPendingKind, listerReleaseKey } from "../paths";

// The farmer or facility that listed a batch releases its reservation.
export default function ListerRelease({ role, back }) {
  return (
    <ReleaseReservation
      mode="lister"
      flowKey={listerReleaseKey(role)}
      pendingKind={listerPendingKind(role)}
      back={back}
      eyebrow={ROLE_LABELS[role]}
    />
  );
}
