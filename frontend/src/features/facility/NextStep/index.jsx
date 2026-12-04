import { Box } from "@mui/material";
import Button from "../../../components/Button";
import { listerReleasePath } from "../../reservation/paths";
import { TEXT as RESERVATION } from "../../reservation/strings";
import { FACILITIES } from "../config";
import { intakePath, labelPath, listPath } from "../flow";
import { TEXT } from "../strings";

const T = TEXT.inbox;

// What a facility can do with a batch: confirm it ("awaiting"), list it or
// print its label ("holding"), or take back its reservation ("listed").
export default function NextStep({ role, batch: b, group }) {
  if (group === "awaiting") {
    return (
      <Button size="small" to={intakePath(role, b.batchId)}>
        {T.confirm}
      </Button>
    );
  }
  const label = FACILITIES[role].qr && (
    <Button
      size="small"
      variant="secondary"
      to={labelPath(role, b.batchId)}
      target="_blank"
      rel="noreferrer"
    >
      {T.label}
    </Button>
  );
  if (group === "holding") {
    return FACILITIES[role].listing ? (
      <Button size="small" to={listPath(role, b.batchId)}>
        {TEXT.roles[role].list}
      </Button>
    ) : (
      label
    );
  }
  return (
    <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
      {b.status === "Reserved" && (
        <Button
          size="small"
          variant="secondary"
          to={listerReleasePath(role, b.batchId)}
        >
          {RESERVATION.link}
        </Button>
      )}
      {label}
    </Box>
  );
}
