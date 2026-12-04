import {
  getAdminParticipants,
  getApplications,
  getBatchStats,
  getDelayStats,
  searchBatches,
} from "../../../api";
import { PARTICIPANT_ROLES, roleLabel } from "../../../auth/roles";
import { useIntegrity } from "../../../hooks/useIntegrity";
import { useLoad } from "../../../hooks/useLoad";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Notice from "../../../components/Notice";
import PendingNotice from "../../../components/PendingNotice";
import Table from "../../../components/Table";
import { perKey } from "../../../utils/stats";
import { applicationColumns } from "../../admin/applicationTable";
import { reasonCounts } from "../../admin/delayReasons";
import { kindsOf } from "../../pending/kinds";
import OverviewPage from "../OverviewPage";
import { TEXT } from "../strings";

const T = TEXT.admin;
const EMPTY = {
  participants: [],
  stages: [],
  applications: [],
  delays: { delayed: 0, byReason: [] },
  batchIds: [],
};

async function loadAdmin() {
  const [directory, batches, applications, delays, search] = await Promise.all([
    getAdminParticipants(),
    getBatchStats(),
    getApplications(),
    getDelayStats(),
    searchBatches(),
  ]);
  return {
    participants: directory.participants,
    stages: batches.stages,
    applications: applications.applications,
    delays,
    batchIds: search.batches.map((b) => b.batchId),
  };
}

function MismatchNotice({ batchIds }) {
  const { map } = useIntegrity(batchIds);
  const bad = batchIds.filter((id) => map.get(id) === "mismatch");
  if (bad.length === 0) return null;
  return (
    <Notice
      tone="danger"
      action={
        <Button
          variant="dangerOutline"
          size="small"
          to="/admin/batches?integrity=mismatch"
        >
          {T.openBatches}
        </Button>
      }
    >
      {T.mismatch(bad)}
    </Notice>
  );
}

export default function AdminOverview() {
  const load = useLoad(["admin", "overview"], loadAdmin);
  const data = load.data || EMPTY;
  const all = data.participants;
  const active = all.filter((p) => p.roles.length > 0);
  const unavailable = active.filter(
    (p) => p.availability === "unavailable",
  ).length;
  const waiting = data.applications.filter((a) => a.status === "pending");
  const to = "/admin/participants";

  return (
    <OverviewPage
      title={T.title}
      load={load}
      action={<Button to="/admin/applications">{T.review}</Button>}
      notice={<PendingNotice kinds={kindsOf("admin")} />}
      stats={[
        { label: T.participants, value: all.length, to },
        {
          label: T.available,
          value: active.length - unavailable,
          to,
          tone: "success",
        },
        { label: T.unavailable, value: unavailable, to },
        { label: T.noRole, value: all.length - active.length, to },
        {
          label: T.applications,
          value: waiting.length,
          to: "/admin/applications",
          tone: "warning",
        },
      ]}
      charts={[
        {
          // A wallet with two roles counts under both.
          title: T.perRole,
          data: perKey(all, (p) => p.roles, PARTICIPANT_ROLES, roleLabel),
          unit: T.participantUnit,
          horizontal: true,
        },
        {
          title: T.perStage,
          data: data.stages.map((s) => ({
            label: TEXT.stages[s.stage] || s.stage,
            value: s.count,
          })),
          unit: TEXT.batchUnit,
          horizontal: true,
        },
        {
          title: T.delaysByReason,
          data: reasonCounts(data.delays.byReason),
          unit: T.delayUnit,
          horizontal: true,
        },
      ]}
    >
      <MismatchNotice batchIds={data.batchIds} />
      <Card title={T.recent} flush>
        <Table
          columns={applicationColumns}
          rows={data.applications.slice(0, 5)}
          emptyText={T.noApplications}
        />
      </Card>
    </OverviewPage>
  );
}
