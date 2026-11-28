import { useState } from "react";
import { Link } from "react-router-dom";
import { searchBatches } from "../../../api";
import { usePagedList } from "../../../hooks/usePagedList";
import { useDebounced } from "../../../hooks/useDebounced";
import AddressChip from "../../../components/AddressChip";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Pager from "../../../components/Pager";
import Field from "../../../components/Field";
import RefreshButton from "../../../components/RefreshButton";
import StageBadge from "../../../components/StageBadge";
import StatusBadge from "../../../components/StatusBadge";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDay } from "../../../utils/format";
import { TEXT as OVERVIEW } from "../../overview/strings";
import { TEXT } from "../strings";
import "../Participants/style.css";
import "./style.css";

const T = TEXT.batches;
const C = T.columns;
const enc = encodeURIComponent;
const STAGES = Object.keys(OVERVIEW.stages);

const COLUMNS = [
  {
    key: "batch",
    label: C.batch,
    render: (b) => <Link to={`/batches/${enc(b.batchId)}`}>{b.batchId}</Link>,
  },
  {
    key: "farm",
    label: C.farm,
    render: (b) => (
      <AddressChip address={b.farmer.address} name={b.farmer.name} />
    ),
  },
  { key: "variety", label: C.variety, render: (b) => b.oliveType || "" },
  { key: "harvest", label: C.harvest, render: (b) => formatDay(b.harvestDate) },
  {
    key: "quantity",
    label: C.quantity,
    render: (b) =>
      b.quantity === null || b.quantity === "" ? "" : `${b.quantity} kg`,
  },
  { key: "stage", label: C.stage, render: (b) => <StageBadge stage={b.stage} /> },
  {
    key: "status",
    label: C.status,
    render: (b) => <StatusBadge status={b.status} />,
  },
];

const EMPTY = { query: "", stage: "", harvestFrom: "", harvestTo: "" };

// Admin search over GET /batches.
export default function AllBatches() {
  const [filters, setFilters] = useState(EMPTY);
  const query = useDebounced(filters.query.trim());
  const sent = { ...filters, query };
  // YYYY-MM-DD strings compare in date order.
  const badRange =
    filters.harvestFrom &&
    filters.harvestTo &&
    filters.harvestFrom > filters.harvestTo;
  const key = badRange ? null : `batch-search:${JSON.stringify(sent)}`;
  const list = usePagedList(
    () => searchBatches(sent).then((r) => r.batches),
    key,
  );
  const filtered = Object.values(filters).some((v) => v !== "");
  const rows = list.rows || [];

  const set = (name) => (e) =>
    setFilters((f) => ({ ...f, [name]: e.target.value }));

  return (
    <Card page title={T.title}>
      <p className="participants__intro">{T.intro}</p>
      <div className="all-batches__filters">
        <Field label={T.search} name="batch-search" hint={T.searchHint}>
          <input
            id="batch-search"
            type="search"
            maxLength={100}
            value={filters.query}
            onChange={set("query")}
          />
        </Field>
        <Field label={T.stage} name="batch-stage">
          <select id="batch-stage" value={filters.stage} onChange={set("stage")}>
            <option value="">{T.anyStage}</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {OVERVIEW.stages[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={T.harvestFrom}
          name="batch-from"
          error={badRange ? T.badRange : undefined}
        >
          <input
            id="batch-from"
            type="date"
            max={filters.harvestTo || undefined}
            value={filters.harvestFrom}
            onChange={set("harvestFrom")}
          />
        </Field>
        <Field label={T.harvestTo} name="batch-to">
          <input
            id="batch-to"
            type="date"
            min={filters.harvestFrom || undefined}
            value={filters.harvestTo}
            onChange={set("harvestTo")}
          />
        </Field>
      </div>
      <div className="all-batches__bar">
        <span />
        <span className="participants__buttons">
          {filtered && (
            <Button variant="secondary" onClick={() => setFilters(EMPTY)}>
              {T.clear}
            </Button>
          )}
          <RefreshButton loading={list.loading} onClick={list.reload}>
            {T.refresh}
          </RefreshButton>
        </span>
      </div>

      {list.loading && !list.data && <Loading text={T.loading} />}
      <ErrorMessage error={list.error} onRetry={list.reload} />
      {list.rows && !badRange && (
        <>
          <Table
            columns={COLUMNS}
            rows={rows.map((b) => ({ ...b, id: b.batchId }))}
            emptyText={filtered ? T.noMatch : T.empty}
          />
          <Pager list={list} />
        </>
      )}
    </Card>
  );
}
