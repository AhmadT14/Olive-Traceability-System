import { t } from "../../i18n";
import { categoryLabel } from "../../forms/categories";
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

// Each role's own past steps as [{ id, batchId, step, date }].
const STEPS = {
  farmer: async () =>
    (await getFarmerBatches()).batches.map((b) => ({
      id: b.batchId,
      batchId: b.batchId,
      step: t("batch.history.steps.farmer"),
      date: b.createdAt,
    })),
  transporter: async () =>
    (await getCompletedTransporterJobs()).jobs.map((j) => ({
      id: j.id,
      batchId: j.batchId,
      step: t("batch.history.steps.transporter", {
        name: partyName(j.destination),
      }),
      date: j.createdAt,
    })),
  facility: async (role) => {
    // The mill receives olives in kilograms; the others oil in litres.
    const unit = t(`units.${role === "mill" ? "kg" : "L"}`);
    return (await getReceivedBatches({ role })).batches.map((b) => ({
      id: b.txHash,
      batchId: b.batchId,
      step:
        b.quantityReceived != null && b.quantityReceived !== ""
          ? t("batch.history.steps.facility", {
              quantity: `${b.quantityReceived} ${unit}`,
            })
          : t("batch.history.steps.facilityNoQuantity"),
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
      label: t("batch.columns.batch"),
      render: (r) => (
        <>
          <BatchLink batchId={r.batchId} />
          {r.batch && (
            <Dim>
              {[
                r.batch.farmer.name,
                r.batch.oliveType &&
                  categoryLabel("olive_type", r.batch.oliveType),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Dim>
          )}
        </>
      ),
    },
    { key: "step", label: t("batch.columns.step") },
    {
      key: "date",
      label: t("batch.columns.date"),
      render: (r) => formatDay(r.date),
    },
    {
      key: "now",
      label: t("batch.columns.now"),
      render: (r) =>
        r.batch ? (
          <StageBadge stage={r.batch.stage} />
        ) : (
          t("batch.history.unknown")
        ),
    },
    {
      key: "status",
      label: t("batch.columns.status"),
      render: (r) => r.batch && <StatusBadge status={r.batch.status} />,
    },
    {
      key: "integrity",
      label: t("batch.columns.integrity"),
      render: (r) =>
        checks.map.has(r.batchId) ? (
          <IntegrityBadge status={checks.map.get(r.batchId)} />
        ) : (
          checks.loading && `${t("batch.integrity.checking")}...`
        ),
    },
  ];

  return (
    <Page
      eyebrow={ROLE_LABELS[role]}
      title={t("batch.history.title")}
      intro={t(`batch.history.intro.${kind}`)}
      actions={
        <RefreshButton loading={load.loading} onClick={load.reload}>
          {t("batch.refresh")}
        </RefreshButton>
      }
    >
      {load.loading && !load.data && (
        <Loading text={t("batch.history.loading")} />
      )}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <Card
          title={t("batch.history.table")}
          count={all.length}
          flush
          action={
            <SearchInput
              id="history-search"
              label={t("batch.history.search")}
              value={query}
              onChange={setQuery}
            />
          }
        >
          <Table
            columns={columns}
            rows={pages.rows}
            emptyText={
              all.length ? t("batch.history.noMatch") : t("batch.history.empty")
            }
          />
          <Pager list={pages} />
        </Card>
      )}
    </Page>
  );
}
