import { t } from "../../../i18n";
import {
  getCompletedTransporterJobs,
  getMyTransporterJobs,
} from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import Card from "../../../components/Card";
import Page from "../../../components/Page";
import PendingNotice from "../../../components/PendingNotice";
import RefreshButton from "../../../components/RefreshButton";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { PENDING_KINDS } from "../jobs";
import { jobColumns as C } from "../jobTable";
const ACTIVE = [C.batch, C.product, C.from, C.to, C.status, C.action];
const COMPLETED = [C.batch, C.product, C.from, C.to, C.listed];

function Jobs({ title, load, columns, emptyText }) {
  const jobs = load.data && load.data.jobs;
  return (
    <>
      {load.loading && !jobs && (
        <Loading text={t("transporter.myJobs.loading")} />
      )}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {jobs && (
        <Card title={title} count={jobs.length} flush>
          <Table columns={columns} rows={jobs} emptyText={emptyText} />
        </Card>
      )}
    </>
  );
}

export default function MyJobs() {
  const active = useLoad(["jobs", "mine"], getMyTransporterJobs);
  const done = useLoad(["jobs", "completed"], getCompletedTransporterJobs);

  return (
    <Page
      eyebrow={t("transporter.role")}
      title={t("transporter.myJobs.title")}
      actions={
        <RefreshButton
          loading={active.loading || done.loading}
          onClick={() => {
            active.reload();
            done.reload();
          }}
        >
          {t("transporter.refresh")}
        </RefreshButton>
      }
    >
      <PendingNotice kinds={PENDING_KINDS} />
      <Jobs
        title={t("transporter.myJobs.active")}
        load={active}
        columns={ACTIVE}
        emptyText={t("transporter.myJobs.activeEmpty")}
      />
      <Jobs
        title={t("transporter.myJobs.completed")}
        load={done}
        columns={COMPLETED}
        emptyText={t("transporter.myJobs.completedEmpty")}
      />
    </Page>
  );
}
