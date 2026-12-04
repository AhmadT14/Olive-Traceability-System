import Dim from "../../../components/Dim";
import ParticipantName from "../../../components/ParticipantName";
import StatusBadge from "../../../components/StatusBadge";
import { formatDeadline } from "../../../utils/format";
import { TEXT as RESERVATION } from "../../reservation/strings";

// A batch's status, with who reserved it and until when.
export default function StatusCell({ batch: b }) {
  return (
    <>
      <StatusBadge status={b.status} />
      {b.status === "Reserved" && (
        <Dim>
          <ParticipantName address={b.reservedBy} />
          {b.reservedUntil &&
            ` ${RESERVATION.until(formatDeadline(b.reservedUntil))}`}
        </Dim>
      )}
    </>
  );
}
