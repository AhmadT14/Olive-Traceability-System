import { useState } from "react";
import { getMyBatches, getReceivedBatches } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import FilterChips from "../../../components/FilterChips";
import Pager from "../../../components/Pager";
import PendingNotice from "../../../components/PendingNotice";
import Table from "../../../components/Table";
import { perMonth } from "../../../utils/stats";
import { batchColumns, batchRows } from "../../facility/batchTables";
import { FACILITIES } from "../../facility/config";
import { pendingKinds } from "../../facility/flow";
import { batchesOfRole } from "../../facility/roleBatches";
import { TEXT as FACILITY_TEXT } from "../../facility/strings";
import OverviewPage from "../OverviewPage";
import { TEXT } from "../strings";

const T = TEXT.facility;
const EMPTY = {
  awaitingMyConfirmation: [],
  holding: [],
  listedByMe: [],
  received: { batches: [] },
};

// Counted from GET /me/batches, plus the received total from GET
// /me/batches/received.
async function loadBatches(role) {
  const [mine, received] = await Promise.all([
    getMyBatches(),
    getReceivedBatches(),
  ]);
  return { ...batchesOfRole(role, mine), received };
}

// Everything the facility has to do something with, in one table. Each row
// keeps its group, which decides its next step.
function BatchTable({ role, data }) {
  const [filter, setFilter] = useState("");
  const groups = [
    ["awaiting", T.awaitingChip, data.awaitingMyConfirmation],
    ["holding", FACILITY_TEXT.roles[role].holding, data.holding],
    ...(FACILITIES[role].listing
      ? [["listed", T.listedChip, data.listedByMe]]
      : []),
  ];
  const all = groups.flatMap(([group, , list]) =>
    batchRows(list).map((b) => ({ ...b, group })),
  );
  const shown = filter ? all.filter((b) => b.group === filter) : all;
  const pages = usePages(shown, filter);
  return (
    <Card
      title={T.table}
      count={all.length}
      flush
      action={
        <FilterChips
          label={T.table}
          value={filter}
          onChange={setFilter}
          options={[
            { value: "", label: T.all, count: all.length },
            ...groups.map(([value, label, list]) => ({
              value,
              label,
              count: list.length,
            })),
          ]}
        />
      }
    >
      <Table
        columns={batchColumns(role)}
        rows={pages.rows}
        emptyText={T.none}
      />
      <Pager list={pages} />
    </Card>
  );
}

// Overview for mill, storage, exporter, importer and retailer.
export default function FacilityOverview({ role }) {
  const load = useLoad(["me", "facility-overview", role], () =>
    loadBatches(role),
  );
  const data = load.data || EMPTY;
  const received = data.received.batches;
  const inbox = `/${role}/inbox`;
  const isRetailer = !FACILITIES[role].listing;
  const { unit, unitOne } = FACILITY_TEXT.roles[role];

  return (
    <OverviewPage
      title={isRetailer ? T.shop : T.title[role]}
      load={load}
      action={
        <Button to={isRetailer ? "/retailer/inventory" : inbox}>
          {isRetailer ? T.inventory : T.inbox}
        </Button>
      }
      notice={<PendingNotice kinds={pendingKinds(role)} />}
      stats={[
        {
          label: T.awaiting,
          value: data.awaitingMyConfirmation.length,
          to: inbox,
          tone: "warning",
        },
        {
          label: T.holding[role],
          value: data.holding.length,
          to: isRetailer ? "/retailer/inventory" : inbox,
        },
        ...(isRetailer
          ? []
          : [{ label: T.listed, value: data.listedByMe.length, to: inbox }]),
        {
          label: T.received,
          value: received.length,
          to: `/${role}/history`,
          tone: "success",
        },
      ]}
      charts={[
        {
          title: T.receivedPerMonth,
          data: perMonth(received, (b) => b.receivedAt),
          unit: TEXT.batchUnit,
        },
        {
          title: T.quantityPerMonth(unit),
          data: perMonth(received, (b) => b.receivedAt, {
            amountOf: (b) => b.quantityReceived,
          }),
          unit: { one: unitOne, other: unit },
        },
      ]}
    >
      <BatchTable role={role} data={data} />
    </OverviewPage>
  );
}
