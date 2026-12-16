import { t } from "../../../i18n";
import { useState } from "react";
import {
  getCompletedTransporterJobs,
  getJobStats,
  getMyTransporterJobs,
  getTransporterJobs,
} from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import FilterChips from "../../../components/FilterChips";
import Pager from "../../../components/Pager";
import PendingNotice from "../../../components/PendingNotice";
import Table from "../../../components/Table";
import { PENDING_KINDS } from "../../transporter/jobs";
import { jobColumns as C } from "../../transporter/jobTable";
import OverviewPage from "../OverviewPage";
const COLUMNS = [C.batch, C.product, C.from, C.to, C.status, C.action];

// A leg of GET /me/stats/jobs is named by the stage the job leaves from
// (FARMER to MILL is "Farm"), like the job's own `stage`.
const LEG_OF = {
  FARMER: "Farm",
  MILL: "Mill",
  STORAGE: "Storage",
  EXPORTER: "Exporter",
  IMPORTER: "Importer",
};
const byLeg = (routes, count) =>
  routes
    .filter((r) => LEG_OF[r.from])
    .map((r) => ({
      label: t(`overview.transporter.legs.${LEG_OF[r.from]}`),
      value: r[count],
    }));

async function loadJobs() {
  const [open, mine, completed, stats] = await Promise.all([
    getTransporterJobs(),
    getMyTransporterJobs(),
    getCompletedTransporterJobs(),
    getJobStats(),
  ]);
  return {
    open: open.jobs,
    mine: mine.jobs,
    completed: completed.jobs,
    routes: stats.routes,
  };
}

function JobTable({ data }) {
  const [filter, setFilter] = useState("");
  const groups = {
    "": [...data.mine, ...data.open, ...data.completed],
    open: data.open,
    mine: data.mine,
    completed: data.completed,
  };
  const pages = usePages(groups[filter], filter);
  return (
    <Card
      title={t("overview.transporter.table")}
      count={groups[""].length}
      flush
      action={
        <FilterChips
          label={t("overview.transporter.table")}
          value={filter}
          onChange={setFilter}
          options={Object.entries(
            t("overview.transporter.chips", { returnObjects: true }),
          ).map(([value, label]) => ({
            value,
            label,
            count: groups[value].length,
          }))}
        />
      }
    >
      <Table
        columns={COLUMNS}
        rows={pages.rows}
        emptyText={t("overview.transporter.none")}
      />
      <Pager list={pages} />
    </Card>
  );
}

export default function TransporterOverview() {
  const load = useLoad(["jobs", "overview"], loadJobs);
  const data = load.data || { open: [], mine: [], completed: [], routes: [] };
  const count = (status) => data.mine.filter((j) => j.status === status).length;
  const active = "/transporter/active";

  return (
    <OverviewPage
      title={t("overview.transporter.title")}
      load={load}
      action={
        <Button to="/transporter/jobs">
          {t("overview.transporter.board")}
        </Button>
      }
      notice={<PendingNotice kinds={PENDING_KINDS} />}
      stats={[
        {
          label: t("overview.transporter.open"),
          value: data.open.length,
          to: "/transporter/jobs",
        },
        {
          label: t("overview.transporter.reserved"),
          value: count("reserved"),
          to: active,
          tone: "warning",
        },
        {
          label: t("overview.transporter.carrying"),
          value: count("claimed"),
          to: active,
          tone: "warning",
        },
        {
          label: t("overview.transporter.handedOver"),
          value: count("handover_pending"),
          to: active,
        },
        {
          label: t("overview.transporter.completed"),
          value: data.completed.length,
          to: "/transporter/history",
          tone: "success",
        },
      ]}
      charts={[
        {
          title: t("overview.transporter.openByLeg"),
          data: byLeg(data.routes, "open"),
          unit: t("overview.jobUnit", { returnObjects: true }),
          horizontal: true,
        },
        {
          title: t("overview.transporter.completedByLeg"),
          data: byLeg(data.routes, "completed"),
          unit: t("overview.jobUnit", { returnObjects: true }),
          horizontal: true,
        },
      ]}
    >
      <JobTable data={data} />
    </OverviewPage>
  );
}
