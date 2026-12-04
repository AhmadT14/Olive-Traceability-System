import { Box } from "@mui/material";
import Badge from "../../components/Badge";
import BatchLink from "../../components/BatchLink";
import Button from "../../components/Button";
import Dim from "../../components/Dim";
import { formatDay, formatDeadline, isPast } from "../../utils/format";
import {
  claimPath,
  deliverPath,
  partyName,
  productLabel,
  releasePath,
  reservePath,
} from "./jobs";
import { TEXT } from "./strings";

const T = TEXT.myJobs;
const C = T.columns;

const STATUS_TONE = {
  available: "warning",
  reserved: "neutral",
  claimed: "warning",
  handover_pending: "warning",
  completed: "success",
};

const ranOut = (j) => j.status === "reserved" && isPast(j.reservedUntil);

function status(j) {
  if (ranOut(j)) {
    return (
      <Badge tone="warning" dot>
        {T.expired}
      </Badge>
    );
  }
  return (
    <>
      <Badge tone={STATUS_TONE[j.status]} dot>
        {TEXT.status[j.status] || j.status}
      </Badge>
      {j.status === "reserved" && j.reservedUntil && (
        <Dim>{T.until(formatDeadline(j.reservedUntil))}</Dim>
      )}
    </>
  );
}

function action(j) {
  const button = (to, text, variant) => (
    <Button size="small" to={to} variant={variant}>
      {text}
    </Button>
  );
  // Until the backend puts it back on the board (within a minute).
  if (ranOut(j)) return button("/transporter/jobs", T.reserveAgain, "secondary");
  if (j.status === "available") {
    return button(reservePath(j.batchId), T.reserve);
  }
  if (j.status === "reserved") {
    return (
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
        {button(releasePath(j.batchId), T.release, "secondary")}
        {button(claimPath(j.batchId), T.pickUp)}
      </Box>
    );
  }
  if (j.status === "claimed") return button(deliverPath(j.batchId), T.deliver);
  if (j.status === "handover_pending") return <Dim>{T.waitingReceiver}</Dim>;
  return null;
}

// Columns of every transporter job table.
export const jobColumns = {
  batch: {
    key: "batchId",
    label: C.batchId,
    render: (j) => <BatchLink batchId={j.batchId} />,
  },
  product: {
    key: "product",
    label: C.product,
    render: (j) => productLabel(j.stage),
  },
  from: { key: "from", label: C.from, render: (j) => partyName(j.source) },
  to: { key: "to", label: C.to, render: (j) => partyName(j.destination) },
  status: { key: "status", label: C.status, render: status },
  listed: {
    key: "listed",
    label: C.listed,
    render: (j) => formatDay(j.createdAt),
  },
  action: { key: "action", label: "", hidden: "Actions", align: "right", render: action },
};
