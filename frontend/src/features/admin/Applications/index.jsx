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
import { TEXT } from "../../signup/strings";
import { TEXT as ADMIN } from "../strings";
import { applicationColumns } from "../applicationTable";
import { ADMIN_PENDING, APPROVE_KEY } from "../paths";

const T = TEXT.admin;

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
      eyebrow={ADMIN.role}
      title={T.title}
      intro={T.intro}
      actions={
        <RefreshButton loading={load.loading} onClick={load.reload}>
          {T.refresh}
        </RefreshButton>
      }
    >
      <PendingNotice kinds={ADMIN_PENDING} only={APPROVE_KEY} />
      {load.loading && !load.data && <Loading text={T.loading} />}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <Card
          title={T.title}
          count={all.length}
          flush
          action={
            <FilterChips
              label={T.filter}
              value={status}
              onChange={setStatus}
              options={Object.entries(T.filters).map(([value, label]) => ({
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
            emptyText={T.empty}
          />
          <Pager list={pages} />
        </Card>
      )}
    </Page>
  );
}
