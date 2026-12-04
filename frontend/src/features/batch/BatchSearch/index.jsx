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
import { TEXT } from "../strings";

const T = TEXT.find;
const C = TEXT.columns;
const EMPTY = { query: "", stage: "", harvestFrom: "", harvestTo: "" };

const COLUMNS = [
  {
    key: "batch",
    label: C.batch,
    render: (b) => <BatchLink batchId={b.batchId} />,
  },
  {
    key: "farm",
    label: C.farm,
    render: (b) => (
      <>
        <AddressChip address={b.farmer.address} name={b.farmer.name} />
        {b.oliveType && <Dim>{b.oliveType}</Dim>}
      </>
    ),
  },
  {
    key: "harvest",
    label: C.harvest,
    render: (b) => formatDay(b.harvestDate),
  },
  {
    key: "quantity",
    label: C.quantity,
    align: "right",
    render: (b) =>
      b.quantity === null || b.quantity === ""
        ? ""
        : Number(b.quantity).toLocaleString(),
  },
  {
    key: "stage",
    label: C.stage,
    render: (b) => <StageBadge stage={b.stage} />,
  },
  {
    key: "status",
    label: C.status,
    render: (b) => <StatusBadge status={b.status} />,
  },
];

const I = TEXT.integrity;

function IntegrityChips({ batches, map, value, onChange }) {
  const count = (status) =>
    batches.filter((b) => map.get(b.batchId) === status).length;
  return (
    <FilterChips
      label={C.integrity}
      value={value}
      onChange={onChange}
      options={[
        { value: "", label: I.all, count: batches.length },
        ...Object.entries(I.statuses).map(([status, label]) => ({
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
  const query = useDebounced(filters.query.trim());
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
            label: C.integrity,
            render: (b) =>
              checks.map.has(b.batchId) ? (
                <IntegrityBadge status={checks.map.get(b.batchId)} />
              ) : (
                checks.loading && `${I.checking}...`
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
            label={T.search}
            hint={T.searchHint}
            type="search"
            inputProps={{ maxLength: 100 }}
            {...bind("query")}
          />
          <SelectInput
            label={T.stage}
            options={STAGES.map((s) => ({ value: s.key, label: s.label }))}
            placeholder={T.anyStage}
            {...bind("stage")}
          />
          <TextInput
            label={T.harvestFrom}
            type="date"
            error={badRange ? T.badRange : undefined}
            inputProps={{ max: filters.harvestTo || undefined }}
            {...bind("harvestFrom")}
          />
          <TextInput
            label={T.harvestTo}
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
              {T.clear}
            </Button>
          </div>
        )}
        {load.loading && !found && <Loading text={T.loading} />}
        <ErrorMessage error={load.error} onRetry={load.reload} />
        <ErrorMessage error={checks.error} onRetry={checks.reload} />
        {found && found.length === 0 && query && (
          <Notice
            tone="neutral"
            action={
              <Button
                variant="secondary"
                size="small"
                to={`/batches/${encodeURIComponent(query)}`}
              >
                {T.openExact}
              </Button>
            }
          >
            {T.exact(query)}
          </Notice>
        )}
      </Box>
      {found && (
        <>
          <Table
            columns={columns}
            rows={pages.rows.map((b) => ({ ...b, id: b.batchId }))}
            emptyText={filtered || wanted ? T.noMatch : T.empty}
          />
          <Pager list={pages} />
        </>
      )}
    </Card>
  );
}
