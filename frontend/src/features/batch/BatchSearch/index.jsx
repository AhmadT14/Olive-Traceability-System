import { t } from "../../../i18n";
import { categoryLabel } from "../../../forms/categories";
import { useState } from "react";
import { Box } from "@mui/material";
import { searchBatches } from "../../../api";
import { useDebounced } from "../../../hooks/useDebounced";
import { useIntegrity } from "../../../hooks/useIntegrity";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import AddressChip from "../../../components/AddressChip";
import BatchLink from "../../../components/BatchLink";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Dim from "../../../components/Dim";
import FilterChips from "../../../components/FilterChips";
import IntegrityBadge from "../../../components/IntegrityBadge";
import Notice from "../../../components/Notice";
import Pager from "../../../components/Pager";
import StageBadge from "../../../components/StageBadge";
import { STAGES } from "../../../components/StageBadge/stages";
import StatusBadge from "../../../components/StatusBadge";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { FormGrid, SelectInput, TextInput } from "../../../components/form";
import { formatDay } from "../../../utils/format";
import { isBatchId, normalizeBatchId } from "../../../utils/batchId";
const EMPTY = { query: "", stage: "", harvestFrom: "", harvestTo: "" };

const COLUMNS = [
  {
    key: "batch",
    get label() {
      return t("batch.columns.batch");
    },
    render: (b) => <BatchLink batchId={b.batchId} />,
  },
  {
    key: "farm",
    get label() {
      return t("batch.columns.farm");
    },
    render: (b) => (
      <>
        <AddressChip address={b.farmer.address} name={b.farmer.name} />
        {b.oliveType && <Dim>{categoryLabel("olive_type", b.oliveType)}</Dim>}
      </>
    ),
  },
  {
    key: "harvest",
    get label() {
      return t("batch.columns.harvest");
    },
    render: (b) => formatDay(b.harvestDate),
  },
  {
    key: "quantity",
    get label() {
      return t("batch.columns.quantity");
    },
    align: "right",
    render: (b) =>
      b.quantity === null || b.quantity === ""
        ? ""
        : Number(b.quantity).toLocaleString(),
  },
  {
    key: "stage",
    get label() {
      return t("batch.columns.stage");
    },
    render: (b) => <StageBadge stage={b.stage} />,
  },
  {
    key: "status",
    get label() {
      return t("batch.columns.status");
    },
    render: (b) => <StatusBadge status={b.status} />,
  },
];

function IntegrityChips({ batches, map, value, onChange }) {
  const count = (status) =>
    batches.filter((b) => map.get(b.batchId) === status).length;
  return (
    <FilterChips
      label={t("batch.columns.integrity")}
      value={value}
      onChange={onChange}
      options={[
        { value: "", label: t("batch.integrity.all"), count: batches.length },
        ...Object.entries(
          t("batch.integrity.statuses", { returnObjects: true }),
        ).map(([status, label]) => ({
          value: status,
          label,
          count: count(status),
        })),
      ]}
    />
  );
}

// Search over GET /batches, in a card. `integrity` ({ value, onChange }) also
// checks every batch found against the blockchain, for a column and a filter
// by the result.
export default function BatchSearch({ title, extraColumns = [], integrity }) {
  const [filters, setFilters] = useState(EMPTY);
  const typed = useDebounced(filters.query.trim());
  // A whole batch code is searched in the form batches use.
  const isCode = isBatchId(normalizeBatchId(typed));
  const query = isCode ? normalizeBatchId(typed) : typed;
  const sent = { ...filters, query };
  // YYYY-MM-DD strings compare in date order.
  const badRange =
    filters.harvestFrom &&
    filters.harvestTo &&
    filters.harvestFrom > filters.harvestTo;
  const load = useLoad(badRange ? null : ["batches", "search", sent], () =>
    searchBatches(sent).then((r) => r.batches),
  );
  const found = badRange ? null : load.data;
  const checks = useIntegrity(
    integrity && found ? found.map((b) => b.batchId) : [],
  );
  const wanted = integrity ? integrity.value : "";
  const shown =
    found && wanted
      ? found.filter((b) => checks.map.get(b.batchId) === wanted)
      : found;
  const pages = usePages(shown, `${JSON.stringify(sent)}|${wanted}`);
  const columns = [
    ...COLUMNS,
    ...(integrity
      ? [
          {
            key: "integrity",
            label: t("batch.columns.integrity"),
            render: (b) =>
              checks.map.has(b.batchId) ? (
                <IntegrityBadge status={checks.map.get(b.batchId)} />
              ) : (
                checks.loading && `${t("batch.integrity.checking")}...`
              ),
          },
        ]
      : []),
    ...extraColumns,
  ];
  const filtered = Object.values(filters).some((v) => v !== "");

  const bind = (name) => ({
    id: `batch-${name}`,
    value: filters[name],
    onChange: (value) => setFilters((f) => ({ ...f, [name]: value })),
  });

  return (
    <Card
      title={title}
      count={found ? found.length : undefined}
      flush
      action={
        integrity &&
        found && (
          <IntegrityChips batches={found} map={checks.map} {...integrity} />
        )
      }
    >
      <Box sx={{ display: "grid", gap: 2, p: 2.5 }}>
        <FormGrid min={200}>
          <TextInput
            label={t("batch.find.search")}
            hint={t("batch.find.searchHint")}
            type="search"
            inputProps={{ maxLength: 100 }}
            {...bind("query")}
          />
          <SelectInput
            label={t("batch.find.stage")}
            options={STAGES.map((s) => ({ value: s.key, label: s.label }))}
            placeholder={t("batch.find.anyStage")}
            {...bind("stage")}
          />
          <TextInput
            label={t("batch.find.harvestFrom")}
            type="date"
            error={badRange ? t("batch.find.badRange") : undefined}
            inputProps={{ max: filters.harvestTo || undefined }}
            {...bind("harvestFrom")}
          />
          <TextInput
            label={t("batch.find.harvestTo")}
            type="date"
            inputProps={{ min: filters.harvestFrom || undefined }}
            {...bind("harvestTo")}
          />
        </FormGrid>
        {filtered && (
          <div>
            <Button
              variant="secondary"
              size="small"
              onClick={() => setFilters(EMPTY)}
            >
              {t("batch.find.clear")}
            </Button>
          </div>
        )}
        {load.loading && !found && <Loading text={t("batch.find.loading")} />}
        <ErrorMessage error={load.error} onRetry={load.reload} />
        <ErrorMessage error={checks.error} onRetry={checks.reload} />
        {found && found.length === 0 && query && isCode && (
          <Notice
            tone="neutral"
            action={
              <Button
                variant="secondary"
                size="small"
                to={`/batches/${encodeURIComponent(query)}`}
              >
                {t("batch.find.openExact")}
              </Button>
            }
          >
            {t("batch.find.exact", { id: query })}
          </Notice>
        )}
      </Box>
      {found && (
        <>
          <Table
            columns={columns}
            rows={pages.rows.map((b) => ({ ...b, id: b.batchId }))}
            emptyText={
              filtered || wanted
                ? t("batch.find.noMatch")
                : t("batch.find.empty")
            }
          />
          <Pager list={pages} />
        </>
      )}
    </Card>
  );
}
