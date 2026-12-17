import { formatMinutes } from "../../../utils/format";
import { t } from "../../../i18n";
import { useState } from "react";
import { Box } from "@mui/material";
import { getDelays, getDelayStats } from "../../../api";
import { categoryOptions } from "../../../forms/categories";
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
import { placeLabel, reasonCounts, reasonLabel } from "../delayReasons";

const COLUMNS = [
  {
    key: "batch",
    get label() {
      return t("admin.delays.columns.batch");
    },
    render: (d) => <BatchLink batchId={d.batchId} />,
  },
  {
    key: "transporter",
    get label() {
      return t("admin.delays.columns.transporter");
    },
    render: (d) => <ParticipantName address={d.transporter} />,
  },
  {
    key: "reason",
    get label() {
      return t("admin.delays.columns.reason");
    },
    render: (d) => (
      <Badge tone="warning" wrap>
        {reasonLabel(d.delayReason, d.delayReasonOther)}
      </Badge>
    ),
  },
  {
    key: "location",
    get label() {
      return t("admin.delays.columns.location");
    },
    render: (d) =>
      placeLabel(d.delayLocation, d.delayPlace, d.delayLocationOther),
  },
  {
    key: "recorded",
    get label() {
      return t("admin.delays.columns.recorded");
    },
    render: (d) => formatDay(d.recordedAt),
  },
  {
    key: "delay",
    get label() {
      return t("admin.delays.columns.delay");
    },
    align: "right",
    render: (d) => formatMinutes(d.delayMinutes),
  },
];

function Summary({ stats }) {
  return (
    <>
      <StatTiles
        items={[
          { label: t("admin.delays.deliveries"), value: stats.deliveries },
          {
            label: t("admin.delays.delayed"),
            value: stats.delayed,
            tone: "warning",
          },
          {
            label: t("admin.delays.total"),
            value: formatMinutes(stats.totalMinutes),
          },
          {
            label: t("admin.delays.average"),
            value: formatMinutes(stats.averageMinutes),
          },
          {
            label: t("admin.delays.longest"),
            value: formatMinutes(stats.maxMinutes),
          },
        ]}
      />
      <ChartGrid
        charts={[
          {
            title: t("admin.delays.byReason"),
            data: reasonCounts(stats.byReason),
            unit: t("admin.delays.delayUnit", { returnObjects: true }),
            horizontal: true,
          },
          {
            title: t("admin.delays.byTransporter"),
            data: stats.byTransporter.map((t) => ({
              label: t.name || t("admin.delays.unknownTransporter"),
              value: t.totalMinutes,
            })),
            unit: t("admin.delays.minuteUnit", { returnObjects: true }),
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
      eyebrow={t("admin.role")}
      title={t("admin.delays.title")}
      intro={t("admin.delays.intro")}
      actions={
        <RefreshButton
          loading={stats.loading || load.loading}
          onClick={() => {
            stats.reload();
            load.reload();
          }}
        >
          {t("admin.delays.refresh")}
        </RefreshButton>
      }
    >
      {stats.loading && !stats.data && (
        <Loading text={t("admin.delays.loading")} />
      )}
      <ErrorMessage error={stats.error} onRetry={stats.reload} />
      {stats.data && <Summary stats={stats.data} />}

      <Card title={t("admin.delays.listTitle")} count={pages.total} flush>
        <Box sx={{ p: 2.5 }}>
          <FormGrid min={200}>
            <SelectInput
              id="delay-filter-reason"
              label={t("admin.delays.reason")}
              value={reason}
              onChange={setReason}
              options={categoryOptions("delay_reason")}
              placeholder={t("admin.delays.anyReason")}
            />
            <TextInput
              id="delay-filter-min"
              label={t("admin.delays.minMinutes")}
              type="number"
              value={minMinutes}
              onChange={setMinMinutes}
              inputProps={{ min: 0, step: 1 }}
            />
            <SelectInput
              id="delay-filter-transporter"
              label={t("admin.delays.transporter")}
              value={transporter}
              onChange={setTransporter}
              options={transporters.map((t) => ({
                value: t.address,
                label: t.name || t("admin.delays.unknownTransporter"),
              }))}
              placeholder={t("admin.delays.anyTransporter")}
            />
          </FormGrid>
          {load.loading && !load.data && (
            <Loading text={t("admin.delays.loading")} />
          )}
          <ErrorMessage error={load.error} onRetry={load.reload} />
        </Box>
        {load.data && (
          <>
            <Table
              columns={COLUMNS}
              rows={pages.rows.map((d) => ({ ...d, id: d.txHash }))}
              emptyText={t("admin.delays.empty")}
            />
            <Pager list={pages} />
          </>
        )}
      </Card>
    </Page>
  );
}
