import { useState } from "react";
import { Box } from "@mui/material";
import { getDelays, getDelayStats } from "../../../api";
import { DELAY_REASONS } from "../../../forms/fields";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import BatchLink from "../../../components/BatchLink";
import Badge from "../../../components/Badge";
import Card from "../../../components/Card";
import Page from "../../../components/Page";
import Pager from "../../../components/Pager";
import ParticipantName from "../../../components/ParticipantName";
import RefreshButton from "../../../components/RefreshButton";
import StatTiles from "../../../components/StatTiles";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { FormGrid, SelectInput, TextInput } from "../../../components/form";
import { formatDay } from "../../../utils/format";
import ChartGrid from "../../overview/ChartGrid";
import { reasonCounts, reasonLabel } from "../delayReasons";
import { TEXT } from "../strings";

const T = TEXT.delays;
const C = T.columns;

const COLUMNS = [
  {
    key: "batch",
    label: C.batch,
    render: (d) => <BatchLink batchId={d.batchId} />,
  },
  {
    key: "transporter",
    label: C.transporter,
    render: (d) => <ParticipantName address={d.transporter} />,
  },
  {
    key: "reason",
    label: C.reason,
    render: (d) => <Badge tone="warning">{reasonLabel(d.delayReason)}</Badge>,
  },
  { key: "location", label: C.location, render: (d) => d.delayLocation || "" },
  {
    key: "recorded",
    label: C.recorded,
    render: (d) => formatDay(d.recordedAt),
  },
  {
    key: "delay",
    label: C.delay,
    align: "right",
    render: (d) => T.minutes(d.delayMinutes),
  },
];

function Summary({ stats }) {
  return (
    <>
      <StatTiles
        items={[
          { label: T.deliveries, value: stats.deliveries },
          { label: T.delayed, value: stats.delayed, tone: "warning" },
          { label: T.total, value: T.minutes(stats.totalMinutes) },
          { label: T.average, value: T.minutes(stats.averageMinutes) },
          { label: T.longest, value: T.minutes(stats.maxMinutes) },
        ]}
      />
      <ChartGrid
        charts={[
          {
            title: T.byReason,
            data: reasonCounts(stats.byReason),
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
        ]}
      />
    </>
  );
}

// Admin page for GET /admin/stats/delays and GET /admin/delays.
export default function Delays() {
  const stats = useLoad(["admin", "delay-stats"], getDelayStats);
  const [reason, setReason] = useState("");
  const [minMinutes, setMinMinutes] = useState("");
  const [transporter, setTransporter] = useState("");
  // A half typed or negative number is not sent, so the list does not fail.
  const min = /^\d+$/.test(minMinutes.trim()) ? minMinutes.trim() : "";
  const filters = { reason, minMinutes: min, transporter };
  const load = useLoad(["admin", "delays", filters], () =>
    getDelays(filters).then((r) => r.delays),
  );
  const pages = usePages(load.data, JSON.stringify(filters));
  const transporters = (stats.data && stats.data.byTransporter) || [];

  return (
    <Page
      eyebrow={TEXT.role}
      title={T.title}
      intro={T.intro}
      actions={
        <RefreshButton
          loading={stats.loading || load.loading}
          onClick={() => {
            stats.reload();
            load.reload();
          }}
        >
          {T.refresh}
        </RefreshButton>
      }
    >
      {stats.loading && !stats.data && <Loading text={T.loading} />}
      <ErrorMessage error={stats.error} onRetry={stats.reload} />
      {stats.data && <Summary stats={stats.data} />}

      <Card title={T.listTitle} count={pages.total} flush>
        <Box sx={{ p: 2.5 }}>
          <FormGrid min={200}>
            <SelectInput
              id="delay-filter-reason"
              label={T.reason}
              value={reason}
              onChange={setReason}
              options={DELAY_REASONS}
              placeholder={T.anyReason}
            />
            <TextInput
              id="delay-filter-min"
              label={T.minMinutes}
              type="number"
              value={minMinutes}
              onChange={setMinMinutes}
              inputProps={{ min: 0, step: 1 }}
            />
            <SelectInput
              id="delay-filter-transporter"
              label={T.transporter}
              value={transporter}
              onChange={setTransporter}
              options={transporters.map((t) => ({
                value: t.address,
                label: t.name || T.unknownTransporter,
              }))}
              placeholder={T.anyTransporter}
            />
          </FormGrid>
          {load.loading && !load.data && <Loading text={T.loading} />}
          <ErrorMessage error={load.error} onRetry={load.reload} />
        </Box>
        {load.data && (
          <>
            <Table
              columns={COLUMNS}
              rows={pages.rows.map((d) => ({ ...d, id: d.txHash }))}
              emptyText={T.empty}
            />
            <Pager list={pages} />
          </>
        )}
      </Card>
    </Page>
  );
}
