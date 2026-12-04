import { useState } from "react";
import {
  getCompletedTransporterJobs,
  getFarmerBatches,
  getReceivedBatches,
  searchBatches,
} from "../../api";
import { ROLE_LABELS } from "../../auth/roles";
import { useIntegrity } from "../../hooks/useIntegrity";
import { useLoad } from "../../hooks/useLoad";
import { usePages } from "../../hooks/usePages";
import BatchLink from "../../components/BatchLink";
import Card from "../../components/Card";
import Dim from "../../components/Dim";
import IntegrityBadge from "../../components/IntegrityBadge";
import Page from "../../components/Page";
import Pager from "../../components/Pager";
import RefreshButton from "../../components/RefreshButton";
import StageBadge from "../../components/StageBadge";
import StatusBadge from "../../components/StatusBadge";
import Table from "../../components/Table";
import { Loading, ErrorMessage } from "../../components/State";
import { SearchInput } from "../../components/form";
import { formatDay } from "../../utils/format";
import { partyName } from "../transporter/jobs";
import { TEXT } from "../batch/strings";

const T = TEXT.history;
const C = TEXT.columns;

// Each role's own past steps as [{ id, batchId, step, date }].
const STEPS = {
  farmer: async () =>
    (await getFarmerBatches()).batches.map((b) => ({
      id: b.batchId,
      batchId: b.batchId,
      step: T.steps.farmer,
      date: b.createdAt,
    })),
  transporter: async () =>
    (await getCompletedTransporterJobs()).jobs.map((j) => ({
      id: j.id,
      batchId: j.batchId,
      step: T.steps.transporter(partyName(j.destination)),
      date: j.createdAt,
    })),
  facility: async (role) => {
    // The mill receives olives in kilograms; the others oil in litres.
    const unit = role === "mill" ? "kg" : "L";
    return (await getReceivedBatches()).batches.map((b) => ({
      id: b.txHash,
      batchId: b.batchId,
      step: T.steps.facility(
        b.quantityReceived ? `${b.quantityReceived} ${unit}` : "",
      ),
      date: b.receivedAt,
    }));
  },
};

// Joined with the batch search for the farm and where the batch is now.
async function loadHistory(kind, role) {
  const [steps, all] = await Promise.all([STEPS[kind](role), searchBatches()]);
  const byId = new Map(all.batches.map((b) => [b.batchId, b]));
  return steps.map((s) => ({ ...s, batch: byId.get(s.batchId) || null }));
}

function matches(row, query) {
  const q = query.trim().toLowerCase();
  const b = row.batch;
  return (
    !q ||
    [row.batchId, b && b.oliveType, b && b.farmer.name].some((v) =>
      String(v || "")
        .toLowerCase()
        .includes(q),
    )
  );
}

// Past batches of every role but the admin.
export default function History({ role }) {
  const kind = STEPS[role] ? role : "facility";
  const load = useLoad(["me", "history", role], () => loadHistory(kind, role));
  const [query, setQuery] = useState("");
  const all = load.data || [];
  const pages = usePages(
    all.filter((r) => matches(r, query)),
    query,
  );
  // Only the rows on this page are checked.
  const checks = useIntegrity([...new Set(pages.rows.map((r) => r.batchId))]);

  const columns = [
    {
      key: "batch",
      label: C.batch,
      render: (r) => (
        <>
          <BatchLink batchId={r.batchId} />
          {r.batch && (
            <Dim>
              {[r.batch.farmer.name, r.batch.oliveType]
                .filter(Boolean)
                .join(" · ")}
            </Dim>
          )}
        </>
      ),
    },
    { key: "step", label: C.step },
    { key: "date", label: C.date, render: (r) => formatDay(r.date) },
    {
      key: "now",
      label: C.now,
      render: (r) =>
        r.batch ? <StageBadge stage={r.batch.stage} /> : T.unknown,
    },
    {
      key: "status",
      label: C.status,
      render: (r) => r.batch && <StatusBadge status={r.batch.status} />,
    },
    {
      key: "integrity",
      label: C.integrity,
      render: (r) =>
        checks.map.has(r.batchId) ? (
          <IntegrityBadge status={checks.map.get(r.batchId)} />
        ) : (
          checks.loading && `${TEXT.integrity.checking}...`
        ),
    },
  ];

  return (
    <Page
      eyebrow={ROLE_LABELS[role]}
      title={T.title}
      intro={T.intro[kind]}
      actions={
        <RefreshButton loading={load.loading} onClick={load.reload}>
          {TEXT.refresh}
        </RefreshButton>
      }
    >
      {load.loading && !load.data && <Loading text={T.loading} />}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <Card
          title={T.table}
          count={all.length}
          flush
          action={
            <SearchInput
              id="history-search"
              label={T.search}
              value={query}
              onChange={setQuery}
            />
          }
        >
          <Table
            columns={columns}
            rows={pages.rows}
            emptyText={all.length ? T.noMatch : T.empty}
          />
          <Pager list={pages} />
        </Card>
      )}
    </Page>
  );
}
