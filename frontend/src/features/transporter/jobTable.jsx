import { t } from "../../i18n";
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
  jobProductLabel,
  releasePath,
  reservePath,
} from "./jobs";

const STATUS_TONE = {
  available: "warning",
  reserved: "neutral",
  claimed: "warning",
  handover_pending: "warning",
  completed: "success",
};

// The backend sends no deadline once the chain's clock passed it, and the
// browser's clock can pass it first while no block is mined.
const ranOut = (j) =>
  j.status === "reserved" && (!j.reservedUntil || isPast(j.reservedUntil));

function status(j) {
  if (ranOut(j)) {
    return (
      <Badge tone="warning" dot>
        {t("transporter.myJobs.expired")}
      </Badge>
    );
  }
  return (
    <>
      <Badge tone={STATUS_TONE[j.status]} dot>
        {t(`transporter.status.${j.status}`) || j.status}
      </Badge>
      {j.status === "reserved" && j.reservedUntil && (
        <Dim>
          {t("transporter.myJobs.until", {
            time: formatDeadline(j.reservedUntil),
          })}
        </Dim>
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
  if (ranOut(j))
    return button(
      "/transporter/jobs",
      t("transporter.myJobs.reserveAgain"),
      "secondary",
    );
  if (j.status === "available") {
    return button(reservePath(j.batchId), t("transporter.myJobs.reserve"));
  }
  if (j.status === "reserved") {
    return (
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
        {button(
          releasePath(j.batchId),
          t("transporter.myJobs.release"),
          "secondary",
        )}
        {button(claimPath(j.batchId), t("transporter.myJobs.pickUp"))}
      </Box>
    );
  }
  if (j.status === "claimed")
    return button(deliverPath(j.batchId), t("transporter.myJobs.deliver"));
  if (j.status === "handover_pending")
    return <Dim>{t("transporter.myJobs.waitingReceiver")}</Dim>;
  return null;
}

// Columns of every transporter job table.
export const jobColumns = {
  batch: {
    key: "batchId",
    get label() {
      return t("transporter.myJobs.columns.batchId");
    },
    render: (j) => <BatchLink batchId={j.batchId} />,
  },
  product: {
    key: "product",
    get label() {
      return t("transporter.myJobs.columns.product");
    },
    render: (j) => jobProductLabel(j),
  },
  from: {
    key: "from",
    get label() {
      return t("transporter.myJobs.columns.from");
    },
    render: (j) => partyName(j.source),
  },
  to: {
    key: "to",
    get label() {
      return t("transporter.myJobs.columns.to");
    },
    render: (j) => partyName(j.destination),
  },
  status: {
    key: "status",
    get label() {
      return t("transporter.myJobs.columns.status");
    },
    render: status,
  },
  listed: {
    key: "listed",
    get label() {
      return t("transporter.myJobs.columns.listed");
    },
    render: (j) => formatDay(j.createdAt),
  },
  action: {
    key: "action",
    label: "",
    get hidden() {
      return t("app.actions");
    },
    align: "right",
    render: action,
  },
};
