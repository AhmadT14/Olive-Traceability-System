import { t } from "../../../i18n";
import { useState } from "react";
import { getMyBatches, getReceivedStats } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import FilterChips from "../../../components/FilterChips";
import Pager from "../../../components/Pager";
import PendingNotice from "../../../components/PendingNotice";
import Table from "../../../components/Table";
import { monthly } from "../../../utils/stats";
import { batchColumns, batchRows } from "../../facility/batchTables";
import { FACILITIES } from "../../facility/config";
import { pendingKinds } from "../../facility/flow";
import { batchesOfRole } from "../../facility/roleBatches";
import OverviewPage from "../OverviewPage";
const EMPTY = {
  awaitingMyConfirmation: [],
  holding: [],
  listedByMe: [],
  received: [],
};

// Counted from GET /me/batches, plus the received totals from GET
// /me/stats/received, kept to this role's receipts ("<role>_intake"), so a
// wallet with two facility roles does not add them together.
async function loadBatches(role) {
  const [mine, stats] = await Promise.all([getMyBatches(), getReceivedStats()]);
  const received = stats.byMonth.filter(
    (m) => m.detailsType === `${role}_intake`,
  );
  return { ...batchesOfRole(role, mine), received };
}

// Everything the facility has to do something with, in one table. Each row
// keeps its group, which decides its next step.
function BatchTable({ role, data }) {
  const [filter, setFilter] = useState("");
  const groups = [
    [
      "awaiting",
      t("overview.facility.awaitingChip"),
      data.awaitingMyConfirmation,
    ],
    ["holding", t(`facility.roles.${role}.holding`), data.holding],
    ...(FACILITIES[role].listing
      ? [["listed", t("overview.facility.listedChip"), data.listedByMe]]
      : []),
  ];
  const all = groups.flatMap(([group, , list]) =>
    batchRows(list).map((b) => ({ ...b, group })),
  );
  const shown = filter ? all.filter((b) => b.group === filter) : all;
  const pages = usePages(shown, filter);
  return (
    <Card
      title={t("overview.facility.table")}
      count={all.length}
      flush
      action={
        <FilterChips
          label={t("overview.facility.table")}
          value={filter}
          onChange={setFilter}
          options={[
            { value: "", label: t("overview.facility.all"), count: all.length },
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
        emptyText={t("overview.facility.none")}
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
  const received = data.received;
  const inbox = `/${role}/inbox`;
  const isRetailer = !FACILITIES[role].listing;
  const { unit, unitOne } = t(`facility.roles.${role}`, {
    returnObjects: true,
  });

  return (
    <OverviewPage
      title={
        isRetailer
          ? t("overview.facility.shop")
          : t(`overview.facility.title.${role}`)
      }
      load={load}
      action={
        <Button to={isRetailer ? "/retailer/inventory" : inbox}>
          {isRetailer
            ? t("overview.facility.inventory")
            : t("overview.facility.inbox")}
        </Button>
      }
      notice={<PendingNotice kinds={pendingKinds(role)} />}
      stats={[
        {
          label: t("overview.facility.awaiting"),
          value: data.awaitingMyConfirmation.length,
          to: inbox,
          tone: "warning",
        },
        {
          label: t(`overview.facility.holding.${role}`),
          value: data.holding.length,
          to: isRetailer ? "/retailer/inventory" : inbox,
        },
        ...(isRetailer
          ? []
          : [
              {
                label: t("overview.facility.listed"),
                value: data.listedByMe.length,
                to: inbox,
              },
            ]),
        {
          label: t("overview.facility.received"),
          value: received.reduce((sum, m) => sum + m.batches, 0),
          to: `/${role}/history`,
          tone: "success",
        },
      ]}
      charts={[
        {
          title: t("overview.facility.receivedPerMonth"),
          data: monthly(received, (m) => m.batches),
          unit: t("overview.batchUnit", { returnObjects: true }),
        },
        {
          title: t("overview.facility.quantityPerMonth", { unit }),
          data: monthly(received, (m) => m.quantity),
          unit: { one: unitOne, other: unit },
        },
      ]}
    >
      <BatchTable role={role} data={data} />
    </OverviewPage>
  );
}
