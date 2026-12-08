import { t } from "../../i18n";
import BatchLink from "../../components/BatchLink";
import ParticipantName from "../../components/ParticipantName";
import StageBadge from "../../components/StageBadge";
import NextStep from "./NextStep";
import StatusCell from "./StatusCell";

const batch = {
  key: "batchId",
  get label() {
    return t("facility.inbox.columns.batchId");
  },
  render: (b) => <BatchLink batchId={b.batchId} />,
};
const stage = {
  key: "stage",
  get label() {
    return t("facility.inbox.columns.stage");
  },
  render: (b) => <StageBadge stage={b.stage} />,
};

// Table columns for a facility's batches. `group` is "awaiting", "holding"
// or "listed"; rows of a mixed table carry their own `group`.
export function batchColumns(role, group) {
  const next = {
    key: "next",
    label: "",
    hidden: t("app.actions"),
    align: "right",
    render: (b) => <NextStep role={role} batch={b} group={group || b.group} />,
  };
  const status = {
    key: "status",
    label: t("facility.inbox.columns.status"),
    render: (b) => <StatusCell batch={b} />,
  };
  if (group === "awaiting") {
    const broughtBy = {
      key: "broughtBy",
      label: t("facility.inbox.columns.broughtBy"),
      render: (b) => <ParticipantName address={b.custodian} />,
    };
    return [batch, broughtBy, next];
  }
  if (group === "holding") return [batch, stage, next];
  if (group === "listed") {
    const goingTo = {
      key: "goingTo",
      label: t("facility.inbox.columns.goingTo"),
      render: (b) => <ParticipantName address={b.destination} />,
    };
    return [batch, goingTo, status, next];
  }
  return [batch, stage, status, next];
}

export const batchRows = (list) => list.map((b) => ({ ...b, id: b.batchId }));
