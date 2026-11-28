import { useSearchParams } from "react-router-dom";
import { getAdminParticipants, getRoleChanges } from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import { roleLabel } from "../../../auth/roles";
import { useAsync } from "../../../hooks/useAsync";
import { usePagedList } from "../../../hooks/usePagedList";
import Pager from "../../../components/Pager";
import AddressChip from "../../../components/AddressChip";
import Badge from "../../../components/Badge";
import Card from "../../../components/Card";
import Field from "../../../components/Field";
import RefreshButton from "../../../components/RefreshButton";
import Table from "../../../components/Table";
import TxLink from "../../../components/TxLink";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDate } from "../../../utils/format";
import { TEXT } from "../strings";
import "../Participants/style.css";

const T = TEXT.history;
const C = T.columns;
const lower = (a) => String(a || "").toLowerCase();

// Admin page for GET /admin/role-changes. ?address= shows one wallet.
export default function RoleHistory() {
  const { session } = useAuth();
  const [params, setParams] = useSearchParams();
  const address = params.get("address") || "";
  const list = usePagedList(
    () => getRoleChanges({ address }).then((r) => r.changes),
    `role-changes:${address}`,
  );
  // Names come from the directory, so the table needs no request per row.
  const directory = useAsync(getAdminParticipants, "admin-participants");
  const people = (directory.data && directory.data.participants) || [];
  const names = new Map(people.map((p) => [lower(p.address), p.name]));

  const who = (wallet) => {
    if (session && lower(wallet) === lower(session.address)) {
      return <AddressChip address={wallet} name={T.you} />;
    }
    return <AddressChip address={wallet} name={names.get(lower(wallet))} />;
  };

  const columns = [
    { key: "when", label: C.when, render: (c) => formatDate(c.at) },
    {
      key: "change",
      label: C.change,
      render: (c) =>
        c.action === "granted" ? (
          <Badge tone="success">{T.granted}</Badge>
        ) : (
          <Badge tone="warning">{T.revoked}</Badge>
        ),
    },
    { key: "role", label: C.role, render: (c) => roleLabel(c.role) },
    { key: "participant", label: C.participant, render: (c) => who(c.address) },
    { key: "by", label: C.by, render: (c) => who(c.by) },
    { key: "tx", label: C.tx, render: (c) => <TxLink hash={c.txHash} /> },
  ];

  function choose(value) {
    setParams(value ? { address: value } : {}, { replace: true });
  }

  return (
    <Card page title={T.title}>
      <p className="participants__intro">{T.intro}</p>
      <div className="participants__bar">
        <Field label={T.filter} name="history-participant">
          <select
            id="history-participant"
            value={lower(address)}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">{T.everyone}</option>
            {address && !names.has(lower(address)) && (
              <option value={lower(address)}>{address}</option>
            )}
            {people.map((p) => (
              <option key={p.address} value={lower(p.address)}>
                {p.name || p.address}
              </option>
            ))}
          </select>
        </Field>
        <div className="participants__buttons">
          <RefreshButton loading={list.loading} onClick={list.reload}>
            {T.refresh}
          </RefreshButton>
        </div>
      </div>

      {list.loading && !list.data && <Loading text={T.loading} />}
      <ErrorMessage error={list.error} onRetry={list.reload} />
      {list.rows && (
        <>
          <Table
            columns={columns}
            rows={list.rows.map((c, i) => ({
              ...c,
              id: `${c.txHash}:${c.address}:${c.role}:${i}`,
            }))}
            emptyText={T.empty}
          />
          <Pager list={list} />
        </>
      )}
    </Card>
  );
}
