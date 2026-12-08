import { t } from "../../../i18n";
import { useState } from "react";
import { getApplications } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import Card from "../../../components/Card";
import FilterChips from "../../../components/FilterChips";
import Page from "../../../components/Page";
import Pager from "../../../components/Pager";
import PendingNotice from "../../../components/PendingNotice";
import RefreshButton from "../../../components/RefreshButton";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { applicationColumns } from "../applicationTable";
import { ADMIN_PENDING, APPROVE_KEY } from "../paths";

// The signup applications, the waiting ones first.
export default function Applications() {
  const [status, setStatus] = useState("pending");
  const load = useLoad(["admin", "applications"], () =>
    getApplications().then((r) => r.applications),
  );
  const all = load.data || [];
  const of = (s) => (s ? all.filter((a) => a.status === s) : all);
  const pages = usePages(of(status), status);

  return (
    <Page
      eyebrow={t("admin.role")}
      title={t("applications.admin.title")}
      intro={t("applications.admin.intro")}
      actions={
        <RefreshButton loading={load.loading} onClick={load.reload}>
          {t("applications.admin.refresh")}
        </RefreshButton>
      }
    >
      <PendingNotice kinds={ADMIN_PENDING} only={APPROVE_KEY} />
      {load.loading && !load.data && (
        <Loading text={t("applications.admin.loading")} />
      )}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <Card
          title={t("applications.admin.title")}
          count={all.length}
          flush
          action={
            <FilterChips
              label={t("applications.admin.filter")}
              value={status}
              onChange={setStatus}
              options={Object.entries(
                t("applications.admin.filters", { returnObjects: true }),
              ).map(([value, label]) => ({
                value,
                label,
                count: of(value).length,
              }))}
            />
          }
        >
          <Table
            columns={applicationColumns}
            rows={pages.rows}
            emptyText={t("applications.admin.empty")}
          />
          <Pager list={pages} />
        </Card>
      )}
    </Page>
  );
}
