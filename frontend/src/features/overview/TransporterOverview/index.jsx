import { useState } from "react";
import {
  getCompletedTransporterJobs,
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
import { perKey } from "../../../utils/stats";
import { PENDING_KINDS } from "../../transporter/jobs";
import { jobColumns as C } from "../../transporter/jobTable";
import OverviewPage from "../OverviewPage";
import { TEXT } from "../strings";

const T = TEXT.transporter;
const LEGS = Object.keys(T.legs);
const COLUMNS = [C.batch, C.product, C.from, C.to, C.status, C.action];
const byLeg = (jobs) =>
  perKey(
    jobs,
    (j) => j.stage,
    LEGS,
    (s) => T.legs[s],
  );

async function loadJobs() {
  const [open, mine, completed] = await Promise.all([
    getTransporterJobs(),
    getMyTransporterJobs(),
    getCompletedTransporterJobs(),
  ]);
  return { open: open.jobs, mine: mine.jobs, completed: completed.jobs };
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
      title={T.table}
      count={groups[""].length}
      flush
      action={
        <FilterChips
          label={T.table}
          value={filter}
          onChange={setFilter}
          options={Object.entries(T.chips).map(([value, label]) => ({
            value,
            label,
            count: groups[value].length,
          }))}
        />
      }
    >
      <Table columns={COLUMNS} rows={pages.rows} emptyText={T.none} />
      <Pager list={pages} />
    </Card>
  );
}

export default function TransporterOverview() {
  const load = useLoad(["jobs", "overview"], loadJobs);
  const data = load.data || { open: [], mine: [], completed: [] };
  const count = (status) => data.mine.filter((j) => j.status === status).length;
  const active = "/transporter/active";

  return (
    <OverviewPage
      title={T.title}
      load={load}
      action={<Button to="/transporter/jobs">{T.board}</Button>}
      notice={<PendingNotice kinds={PENDING_KINDS} />}
      stats={[
        { label: T.open, value: data.open.length, to: "/transporter/jobs" },
        {
          label: T.reserved,
          value: count("reserved"),
          to: active,
          tone: "warning",
        },
        {
          label: T.carrying,
          value: count("claimed"),
          to: active,
          tone: "warning",
        },
        { label: T.handedOver, value: count("handover_pending"), to: active },
        {
          label: T.completed,
          value: data.completed.length,
          to: "/transporter/history",
          tone: "success",
        },
      ]}
      charts={[
        {
          title: T.openByLeg,
          data: byLeg(data.open),
          unit: TEXT.jobUnit,
          horizontal: true,
        },
        {
          title: T.completedByLeg,
          data: byLeg(data.completed),
          unit: TEXT.jobUnit,
          horizontal: true,
        },
      ]}
    >
      <JobTable data={data} />
    </OverviewPage>
  );
}
