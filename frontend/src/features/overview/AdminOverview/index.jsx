import { t } from "../../../i18n";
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
          {t("overview.admin.openBatches")}
        </Button>
      }
    >
      {bad.length === 1
        ? t("overview.admin.mismatchOne", { id: bad[0] })
        : t("overview.admin.mismatchMany", {
            count: bad.length,
            ids: bad.join(t("app.listSeparator")),
          })}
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
      title={t("overview.admin.title")}
      load={load}
      action={
        <Button to="/admin/applications">{t("overview.admin.review")}</Button>
      }
      notice={<PendingNotice kinds={kindsOf("admin")} />}
      stats={[
        { label: t("overview.admin.participants"), value: all.length, to },
        {
          label: t("overview.admin.available"),
          value: active.length - unavailable,
          to,
          tone: "success",
        },
        { label: t("overview.admin.unavailable"), value: unavailable, to },
        {
          label: t("overview.admin.noRole"),
          value: all.length - active.length,
          to,
        },
        {
          label: t("overview.admin.applications"),
          value: waiting.length,
          to: "/admin/applications",
          tone: "warning",
        },
      ]}
      charts={[
        {
          // A wallet with two roles counts under both.
          title: t("overview.admin.perRole"),
          data: perKey(all, (p) => p.roles, PARTICIPANT_ROLES, roleLabel),
          unit: t("overview.admin.participantUnit", { returnObjects: true }),
          horizontal: true,
        },
        {
          title: t("overview.admin.perStage"),
          data: data.stages.map((s) => ({
            label: t(`overview.stages.${s.stage}`) || s.stage,
            value: s.count,
          })),
          unit: t("overview.batchUnit", { returnObjects: true }),
          horizontal: true,
        },
        {
          title: t("overview.admin.delaysByReason"),
          data: reasonCounts(data.delays.byReason),
          unit: t("overview.admin.delayUnit", { returnObjects: true }),
          horizontal: true,
        },
      ]}
    >
      <MismatchNotice batchIds={data.batchIds} />
      <Card title={t("overview.admin.recent")} flush>
        <Table
          columns={applicationColumns}
          rows={data.applications.slice(0, 5)}
          emptyText={t("overview.admin.noApplications")}
        />
      </Card>
    </OverviewPage>
  );
}
