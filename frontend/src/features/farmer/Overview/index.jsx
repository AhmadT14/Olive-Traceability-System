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
import { TEXT as OVERVIEW } from "../../overview/strings";
import { kindsOf } from "../../pending/kinds";
import { listerReleasePath } from "../../reservation/paths";
import { TEXT as RESERVATION } from "../../reservation/strings";
import { TEXT } from "../strings";
import { viewBatches } from "./batchList";

const T = TEXT.overview;
const C = T.columns;

const COLUMNS = [
  {
    key: "batchId",
    label: C.batchId,
    render: (b) => <BatchLink batchId={b.batchId} />,
  },
  {
    key: "harvest",
    label: C.harvest,
    render: (b) => (
      <>
        {formatDay(b.harvestDate)}
        {b.olive_type && <Dim>{b.olive_type}</Dim>}
      </>
    ),
  },
  {
    key: "stage",
    label: C.stage,
    render: (b) => <StageBadge stage={b.stage} />,
  },
  {
    key: "status",
    label: C.status,
    render: (b) => <StatusCell batch={b} />,
  },
  {
    key: "heldBy",
    label: C.heldBy,
    render: (b) => <ParticipantName address={b.custodian} />,
  },
  {
    key: "quantity",
    label: C.quantity,
    align: "right",
    render: (b) =>
      b.quantity == null ? "" : Number(b.quantity).toLocaleString(),
  },
  {
    // The farmer is still the custodian while a batch is reserved, so it can
    // give the job back to the board.
    key: "action",
    label: "",
    hidden: "Actions",
    align: "right",
    render: (b) =>
      b.stage === "Farm" &&
      b.status === "Reserved" && (
        <Button
          size="small"
          variant="secondary"
          to={listerReleasePath("farmer", b.batchId)}
        >
          {RESERVATION.link}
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
    { value: "", label: T.all, count: batches.length },
    ...Object.entries(STATUS).map(([value, { label }]) => ({
      value,
      label,
      count: batches.filter((b) => b.status === value).length,
    })),
  ].filter((c) => c.value === "" || c.value === status || c.count > 0);

  return (
    <Card
      title={T.table}
      count={batches.length}
      flush
      action={
        <FilterChips
          label={C.status}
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
            label={T.sort}
            value={sort}
            onChange={setSort}
            options={Object.entries(T.sorts).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Box>
      )}
      <Table
        columns={COLUMNS}
        rows={pages.rows.map((b) => ({ ...b, id: b.batchId }))}
        emptyText={batches.length > 0 ? T.noMatch : T.empty}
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
      title={T.title}
      load={load}
      action={<Button to="/farmer/batches/new">{T.create}</Button>}
      notice={<PendingNotice kinds={kindsOf("farmer")} />}
      stats={[
        { label: T.total, value: batches.length },
        { label: T.waiting, value: waiting, tone: "warning" },
        { label: T.onTheWay, value: atFarm.length - waiting },
        {
          label: T.atMill,
          value: batches.length - atFarm.length,
          tone: "success",
        },
      ]}
      charts={[
        {
          title: OVERVIEW.farmer.perMonth,
          data: perMonth(batches, (b) => b.createdAt),
          unit: OVERVIEW.batchUnit,
        },
        {
          title: OVERVIEW.farmer.perStage,
          data: perKey(
            batches,
            (b) => b.stage,
            Object.keys(OVERVIEW.stages),
            (s) => OVERVIEW.stages[s],
          ),
          unit: OVERVIEW.batchUnit,
          horizontal: true,
        },
      ]}
    >
      <BatchTable batches={batches} />
    </OverviewPage>
  );
}
