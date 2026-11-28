import { useState } from "react";
import { Link } from "react-router-dom";
import { getDelays, getDelayStats } from "../../../api";
import { useAsync } from "../../../hooks/useAsync";
import { usePagedList } from "../../../hooks/usePagedList";
import Pager from "../../../components/Pager";
import { DELAY_REASONS } from "../../../forms/fields";
import Card from "../../../components/Card";
import Field from "../../../components/Field";
import ParticipantName from "../../../components/ParticipantName";
import RefreshButton from "../../../components/RefreshButton";
import StatTiles from "../../../components/StatTiles";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDay } from "../../../utils/format";
import ChartGrid from "../../overview/ChartGrid";
import { TEXT } from "../strings";
import "../Participants/style.css";
import "./style.css";

const T = TEXT.delays;
const C = T.columns;
const enc = encodeURIComponent;

// The backend lowers the reason and says "unspecified" when it is missing.
function reasonLabel(reason) {
  const key = String(reason || "").toLowerCase();
  if (!key || key === "unspecified") return T.notGiven;
  const option = DELAY_REASONS.find((o) => o.value === key);
  return option ? option.label : reason;
}

const COLUMNS = [
  {
    key: "batch",
    label: C.batch,
    render: (d) => <Link to={`/batches/${enc(d.batchId)}`}>{d.batchId}</Link>,
  },
  {
    key: "transporter",
    label: C.transporter,
    render: (d) => <ParticipantName address={d.transporter} />,
  },
  { key: "delay", label: C.delay, render: (d) => T.minutes(d.delayMinutes) },
  { key: "reason", label: C.reason, render: (d) => reasonLabel(d.delayReason) },
  { key: "location", label: C.location, render: (d) => d.delayLocation || "" },
  {
    key: "recorded",
    label: C.recorded,
    render: (d) => formatDay(d.recordedAt),
  },
];

function Summary({ stats }) {
  const tiles = [
    { label: T.deliveries, value: stats.deliveries },
    { label: T.delayed, value: stats.delayed },
    { label: T.total, value: T.minutes(stats.totalMinutes) },
    { label: T.average, value: T.minutes(stats.averageMinutes) },
    { label: T.longest, value: T.minutes(stats.maxMinutes) },
  ];
  const charts = [
    {
      title: T.byReason,
      data: stats.byReason.map((r) => ({
        label: reasonLabel(r.reason),
        value: r.count,
      })),
      unit: T.delayUnit,
      horizontal: true,
    },
    {
      title: T.byTransporter,
      data: stats.byTransporter.map((t) => ({
        label: t.name || T.unknownTransporter,
        value: t.totalMinutes,
      })),
      unit: T.minuteUnit,
      horizontal: true,
    },
  ];
  return (
    <>
      <StatTiles items={tiles} />
      <ChartGrid charts={charts} />
    </>
  );
}

// Admin page for GET /admin/stats/delays and GET /admin/delays.
export default function Delays() {
  const stats = useAsync(getDelayStats, "admin-delay-stats");
  const [reason, setReason] = useState("");
  const [minMinutes, setMinMinutes] = useState("");
  const [transporter, setTransporter] = useState("");
  // A half typed or negative number is not sent, so the list does not fail.
  const min = /^\d+$/.test(minMinutes.trim()) ? minMinutes.trim() : "";
  const filters = { reason, minMinutes: min, transporter };
  const list = usePagedList(
    () => getDelays(filters).then((r) => r.delays),
    `admin-delays:${reason}:${min}:${transporter}`,
  );
  const transporters = (stats.data && stats.data.byTransporter) || [];

  function reload() {
    stats.reload();
    list.reload();
  }

  return (
    <div className="delays">
      <div className="delays__head">
        <h1 className="delays__title">{T.title}</h1>
        <RefreshButton loading={stats.loading || list.loading} onClick={reload}>
          {T.refresh}
        </RefreshButton>
      </div>
      <p className="participants__intro">{T.intro}</p>

      {stats.loading && !stats.data && <Loading text={T.loading} />}
      <ErrorMessage error={stats.error} onRetry={stats.reload} />
      {stats.data && <Summary stats={stats.data} />}

      <Card title={T.listTitle}>
        <div className="delays__filters">
          <Field label={T.reason} name="delay-filter-reason">
            <select
              id="delay-filter-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              <option value="">{T.anyReason}</option>
              {DELAY_REASONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={T.minMinutes} name="delay-filter-min">
            <input
              id="delay-filter-min"
              type="number"
              min="0"
              step="1"
              value={minMinutes}
              onChange={(e) => setMinMinutes(e.target.value)}
            />
          </Field>
          <Field label={T.transporter} name="delay-filter-transporter">
            <select
              id="delay-filter-transporter"
              value={transporter}
              onChange={(e) => setTransporter(e.target.value)}
            >
              <option value="">{T.anyTransporter}</option>
              {transporters.map((t) => (
                <option key={t.address} value={t.address}>
                  {t.name || T.unknownTransporter}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {list.loading && !list.data && <Loading text={T.loading} />}
        <ErrorMessage error={list.error} onRetry={list.reload} />
        {list.rows && (
          <>
            <Table
              columns={COLUMNS}
              rows={list.rows.map((d) => ({ ...d, id: d.txHash }))}
              emptyText={T.empty}
            />
            <Pager list={list} />
          </>
        )}
      </Card>
    </div>
  );
}
