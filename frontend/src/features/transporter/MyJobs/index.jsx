import { Link } from "react-router-dom";
import {
  getCompletedTransporterJobs,
  getMyTransporterJobs,
} from "../../../api";
import { useAsync } from "../../../hooks/useAsync";
import Card from "../../../components/Card";
import Badge from "../../../components/Badge";
import RefreshButton from "../../../components/RefreshButton";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDay, formatDeadline, isPast } from "../../../utils/format";
import PendingNotice from "../../../components/PendingNotice";
import {
  claimPath,
  partyName,
  productLabel,
  PENDING_KINDS,
  releasePath,
} from "../jobs";
import { TEXT } from "../strings";
import "../../../components/Button/style.css";
import "./style.css";

const T = TEXT.myJobs;
const C = T.columns;
const enc = encodeURIComponent;

const STATUS_TONE = {
  reserved: "neutral",
  claimed: "warning",
  handover_pending: "warning",
  completed: "success",
};

const batchColumn = {
  key: "batchId",
  label: C.batchId,
  render: (j) => <Link to={`/batches/${enc(j.batchId)}`}>{j.batchId}</Link>,
};
const routeColumns = [
  { key: "product", label: C.product, render: (j) => productLabel(j.stage) },
  { key: "from", label: C.from, render: (j) => partyName(j.source) },
  { key: "to", label: C.to, render: (j) => partyName(j.destination) },
];
const statusColumn = {
  key: "status",
  label: C.status,
  render: (j) => {
    if (j.status === "reserved" && isPast(j.reservedUntil)) {
      return <Badge tone="warning">{T.expired}</Badge>;
    }
    return (
      <span className="my-jobs__status">
        <Badge tone={STATUS_TONE[j.status] || "neutral"}>
          {TEXT.status[j.status] || j.status}
        </Badge>
        {j.status === "reserved" && j.reservedUntil && (
          <span className="my-jobs__until">
            {T.until(formatDeadline(j.reservedUntil))}
          </span>
        )}
      </span>
    );
  },
};

const ACTIVE_COLUMNS = [
  batchColumn,
  ...routeColumns,
  statusColumn,
  {
    key: "action",
    label: C.action,
    render: (j) => {
      // Until the backend puts it back on the board (within a minute).
      if (j.status === "reserved" && isPast(j.reservedUntil)) {
        return <Link to="/transporter/jobs">{T.reserveAgain}</Link>;
      }
      if (j.status === "reserved") {
        return (
          <span className="my-jobs__actions">
            <Link to={claimPath(j.batchId)} className="button button--primary">
              {T.pickUp}
            </Link>
            <Link to={releasePath(j.batchId)}>{T.release}</Link>
          </span>
        );
      }
      if (j.status === "claimed") {
        return (
          <Link
            to={`/transporter/active/${enc(j.batchId)}/deliver`}
            className="button button--primary"
          >
            {T.deliver}
          </Link>
        );
      }
      return <span className="my-jobs__note">{T.waitingReceiver}</span>;
    },
  },
];

const COMPLETED_COLUMNS = [
  batchColumn,
  ...routeColumns,
  { key: "listed", label: C.listed, render: (j) => formatDay(j.createdAt) },
];

export default function MyJobs() {
  const active = useAsync(getMyTransporterJobs, "transporter-my-jobs");
  const done = useAsync(getCompletedTransporterJobs, "transporter-done-jobs");

  function reload() {
    active.reload();
    done.reload();
  }

  return (
    <div className="my-jobs">
      <div className="my-jobs__head">
        <h1 className="my-jobs__title">{T.title}</h1>
        <RefreshButton
          loading={active.loading || done.loading}
          onClick={reload}
        >
          {TEXT.refresh}
        </RefreshButton>
      </div>
      <PendingNotice kinds={PENDING_KINDS} />

      <Card title={T.active}>
        {active.loading && !active.data && <Loading text={T.loading} />}
        <ErrorMessage error={active.error} onRetry={active.reload} />
        {active.data && (
          <Table
            columns={ACTIVE_COLUMNS}
            rows={active.data.jobs}
            emptyText={T.activeEmpty}
          />
        )}
      </Card>

      <Card title={T.completed}>
        {done.loading && !done.data && <Loading text={T.loading} />}
        <ErrorMessage error={done.error} onRetry={done.reload} />
        {done.data && (
          <Table
            columns={COMPLETED_COLUMNS}
            rows={done.data.jobs}
            emptyText={T.completedEmpty}
          />
        )}
      </Card>
    </div>
  );
}
