import { useState } from "react";
import { Link } from "react-router-dom";
import { getReceivedBatches, searchBatches } from "../../../api";
import { useAsync } from "../../../hooks/useAsync";
import AddressChip from "../../../components/AddressChip";
import Card from "../../../components/Card";
import Field from "../../../components/Field";
import RefreshButton from "../../../components/RefreshButton";
import StageBadge from "../../../components/StageBadge";
import StatusBadge from "../../../components/StatusBadge";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDay } from "../../../utils/format";
import { batchPath } from "../flow";
import { TEXT } from "../strings";
import "../Inbox/style.css";

const T = TEXT.history;
const C = T.columns;

// Every receipt the caller saved (GET /me/batches/received), joined with the
// batch search (GET /batches) for the farm, variety and where it is now.
async function loadHistory() {
  const [received, all] = await Promise.all([
    getReceivedBatches(),
    searchBatches(),
  ]);
  const byId = new Map(all.batches.map((b) => [b.batchId, b]));
  return received.batches.map((r) => ({
    ...r,
    batch: byId.get(r.batchId) || null,
  }));
}

function columns(unit) {
  return [
    {
      key: "batchId",
      label: C.batchId,
      render: (r) => <Link to={batchPath(r.batchId)}>{r.batchId}</Link>,
    },
    {
      key: "farm",
      label: C.farm,
      render: (r) =>
        r.batch ? (
          <AddressChip
            address={r.batch.farmer.address}
            name={r.batch.farmer.name}
          />
        ) : (
          T.unknown
        ),
    },
    {
      key: "variety",
      label: C.variety,
      render: (r) => (r.batch && r.batch.oliveType) || "",
    },
    {
      key: "received",
      label: C.received,
      render: (r) => formatDay(r.receivedAt),
    },
    {
      key: "quantity",
      label: C.quantity,
      render: (r) =>
        r.quantityReceived === null || r.quantityReceived === ""
          ? ""
          : `${r.quantityReceived} ${unit}`,
    },
    {
      key: "now",
      label: C.now,
      render: (r) =>
        r.batch ? <StageBadge stage={r.batch.stage} /> : T.unknown,
    },
    {
      key: "status",
      label: C.status,
      render: (r) => (r.batch ? <StatusBadge status={r.batch.status} /> : ""),
    },
  ];
}

function matches(row, text) {
  if (!text) return true;
  const b = row.batch || {};
  return [row.batchId, b.oliveType, b.farmer && b.farmer.name].some((v) =>
    String(v || "")
      .toLowerCase()
      .includes(text),
  );
}

// Batch history for mill, storage, exporter, importer and retailer.
export default function History({ role }) {
  const load = useAsync(loadHistory, `${role}-history`);
  const [filter, setFilter] = useState("");
  const all = load.data || [];
  const text = filter.trim().toLowerCase();
  const rows = all
    .filter((r) => matches(r, text))
    .map((r) => ({ ...r, id: r.txHash }));
  // The mill receives olives in kilograms; the others receive oil in litres.
  const unit = role === "mill" ? "kg" : "L";

  return (
    <div className="facility-inbox">
      <div className="facility-inbox__head">
        <h1 className="facility-inbox__title">{T.title}</h1>
        <RefreshButton loading={load.loading} onClick={load.reload}>
          {TEXT.refresh}
        </RefreshButton>
      </div>
      <p>{T.intro}</p>
      {load.loading && !load.data && <Loading text={T.loading} />}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <Card title={T.count(rows.length)}>
          <div className="facility-inbox__filter">
            <Field label={T.filter} name="history-filter" hint={T.filterHint}>
              <input
                id="history-filter"
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </Field>
          </div>
          <Table
            columns={columns(unit)}
            rows={rows}
            emptyText={all.length ? T.noMatch : T.empty}
          />
        </Card>
      )}
    </div>
  );
}
