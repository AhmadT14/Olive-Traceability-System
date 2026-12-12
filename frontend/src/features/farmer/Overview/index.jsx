import { t } from "../../../i18n";
import { categoryLabel } from "../../../forms/categories";
import { useState } from "react";
import { Box } from "@mui/material";
import { getFarmerBatches } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import BatchLink from "../../../components/BatchLink";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Dim from "../../../components/Dim";
import FilterChips from "../../../components/FilterChips";
import Pager from "../../../components/Pager";
import ParticipantName from "../../../components/ParticipantName";
import PendingNotice from "../../../components/PendingNotice";
import StageBadge from "../../../components/StageBadge";
import { STATUS } from "../../../components/StatusBadge/statuses";
import Table from "../../../components/Table";
import { SelectInput } from "../../../components/form";
import { usePages } from "../../../hooks/usePages";
import { formatDay } from "../../../utils/format";
import { perKey, perMonth } from "../../../utils/stats";
import StatusCell from "../../facility/StatusCell";
import OverviewPage from "../../overview/OverviewPage";
import { kindsOf } from "../../pending/kinds";
import { listerReleasePath } from "../../reservation/paths";
import { viewBatches } from "./batchList";

const COLUMNS = [
  {
    key: "batchId",
    get label() {
      return t("farmer.overview.columns.batchId");
    },
    render: (b) => <BatchLink batchId={b.batchId} />,
  },
  {
    key: "harvest",
    get label() {
      return t("farmer.overview.columns.harvest");
    },
    render: (b) => (
      <>
        {formatDay(b.harvestDate)}
        {b.olive_type && <Dim>{categoryLabel("olive_type", b.olive_type)}</Dim>}
      </>
    ),
  },
  {
    key: "stage",
    get label() {
      return t("farmer.overview.columns.stage");
    },
    render: (b) => <StageBadge stage={b.stage} />,
  },
  {
    key: "status",
    get label() {
      return t("farmer.overview.columns.status");
    },
    render: (b) => <StatusCell batch={b} />,
  },
  {
    key: "heldBy",
    get label() {
      return t("farmer.overview.columns.heldBy");
    },
    render: (b) => <ParticipantName address={b.custodian} />,
  },
  {
    key: "quantity",
    get label() {
      return t("farmer.overview.columns.quantity");
    },
    align: "right",
    render: (b) =>
      b.quantity == null ? "" : Number(b.quantity).toLocaleString(),
  },
  {
    // The farmer is still the custodian while a batch is reserved, so it can
    // give the job back to the board.
    key: "action",
    label: "",
    get hidden() {
      return t("app.actions");
    },
    align: "right",
    render: (b) =>
      b.stage === "Farm" &&
      b.status === "Reserved" && (
        <Button
          size="small"
          variant="secondary"
          to={listerReleasePath("farmer", b.batchId)}
        >
          {t("reservation.link")}
        </Button>
      ),
  },
];

function BatchTable({ batches }) {
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const shown = viewBatches(batches, { status, sort });
  const pages = usePages(shown, `${status}|${sort}`);
  const chips = [
    { value: "", label: t("farmer.overview.all"), count: batches.length },
    ...Object.entries(STATUS).map(([value, { label }]) => ({
      value,
      label,
      count: batches.filter((b) => b.status === value).length,
    })),
  ].filter((c) => c.value === "" || c.value === status || c.count > 0);

  return (
    <Card
      title={t("farmer.overview.table")}
      count={batches.length}
      flush
      action={
        <FilterChips
          label={t("farmer.overview.columns.status")}
          options={chips}
          value={status}
          onChange={setStatus}
        />
      }
    >
      {batches.length > 1 && (
        <Box sx={{ width: 260, maxWidth: "100%", p: 2.5 }}>
          <SelectInput
            id="sort-batches"
            label={t("farmer.overview.sort")}
            value={sort}
            onChange={setSort}
            options={Object.entries(
              t("farmer.overview.sorts", { returnObjects: true }),
            ).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Box>
      )}
      <Table
        columns={COLUMNS}
        rows={pages.rows.map((b) => ({ ...b, id: b.batchId }))}
        emptyText={
          batches.length > 0
            ? t("farmer.overview.noMatch")
            : t("farmer.overview.empty")
        }
      />
      <Pager list={pages} />
    </Card>
  );
}

export default function FarmerOverview() {
  const load = useLoad(["me", "created"], getFarmerBatches);
  const batches = load.data ? load.data.batches : [];
  // A farm batch keeps stage "Farm" until the mill confirms receipt, and a
  // reserved batch is still at the farm, waiting for its transporter.
  const atFarm = batches.filter((b) => b.stage === "Farm");
  const waiting = atFarm.filter((b) =>
    ["Listed", "Reserved"].includes(b.status),
  ).length;

  return (
    <OverviewPage
      title={t("farmer.overview.title")}
      load={load}
      action={
        <Button to="/farmer/batches/new">{t("farmer.overview.create")}</Button>
      }
      notice={<PendingNotice kinds={kindsOf("farmer")} />}
      stats={[
        { label: t("farmer.overview.total"), value: batches.length },
        {
          label: t("farmer.overview.waiting"),
          value: waiting,
          tone: "warning",
        },
        {
          label: t("farmer.overview.onTheWay"),
          value: atFarm.length - waiting,
        },
        {
          label: t("farmer.overview.atMill"),
          value: batches.length - atFarm.length,
          tone: "success",
        },
      ]}
      charts={[
        {
          title: t("overview.farmer.perMonth"),
          data: perMonth(batches, (b) => b.createdAt),
          unit: t("overview.batchUnit", { returnObjects: true }),
        },
        {
          title: t("overview.farmer.perStage"),
          data: perKey(
            batches,
            (b) => b.stage,
            Object.keys(t("overview.stages", { returnObjects: true })),
            (s) => t(`overview.stages.${s}`),
          ),
          unit: t("overview.batchUnit", { returnObjects: true }),
          horizontal: true,
        },
      ]}
    >
      <BatchTable batches={batches} />
    </OverviewPage>
  );
}
