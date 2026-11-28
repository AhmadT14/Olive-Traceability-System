import { useState } from "react";
import { Link } from "react-router-dom";
import { getApplications } from "../../../api";
import { usePagedList } from "../../../hooks/usePagedList";
import Pager from "../../../components/Pager";
import { roleLabel } from "../../../auth/roles";
import Card from "../../../components/Card";
import RefreshButton from "../../../components/RefreshButton";
import Badge from "../../../components/Badge";
import Field from "../../../components/Field";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDay, shortAddress } from "../../../utils/format";
import { TEXT } from "../../signup/strings";
import { reviewPath } from "../paths";
import "../Participants/style.css";

const T = TEXT.admin;
const C = T.columns;
const TONES = { pending: "warning", approved: "success", rejected: "neutral" };

export function ApplicationStatus({ status }) {
  return <Badge tone={TONES[status]}>{T.statuses[status] || status}</Badge>;
}

const COLUMNS = [
  {
    key: "name",
    label: C.name,
    render: (a) => (
      <span className="participants__who" title={a.address}>
        <span className="participants__name">{a.profile.name}</span>
        <span className="participants__wallet">{shortAddress(a.address)}</span>
      </span>
    ),
  },
  { key: "role", label: C.role, render: (a) => roleLabel(a.role) },
  { key: "sent", label: C.sent, render: (a) => formatDay(a.createdAt) },
  {
    key: "status",
    label: C.status,
    render: (a) => <ApplicationStatus status={a.status} />,
  },
  {
    key: "actions",
    label: C.actions,
    render: (a) => <Link to={reviewPath(a.id)}>{T.review}</Link>,
  },
];

// The admin's list of signup applications, waiting ones first by default.
export default function Applications() {
  const [status, setStatus] = useState("pending");
  const list = usePagedList(
    () => getApplications(status).then((r) => r.applications),
    `applications:${status}`,
  );

  return (
    <Card page title={T.title}>
      <p className="participants__intro">{T.intro}</p>
      <div className="participants__bar">
        <Field label={T.filter} name="application-status">
          <select
            id="application-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {Object.entries(T.filters).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <div className="participants__buttons">
          <RefreshButton loading={list.loading} onClick={list.reload}>
            {T.refresh}
          </RefreshButton>
        </div>
      </div>

      {list.loading && !list.data && <Loading text={T.loading} />}
      <ErrorMessage error={list.error} onRetry={list.reload} />
      {list.rows && (
        <>
          <Table columns={COLUMNS} rows={list.rows} emptyText={T.empty} />
          <Pager list={list} />
        </>
      )}
    </Card>
  );
}
