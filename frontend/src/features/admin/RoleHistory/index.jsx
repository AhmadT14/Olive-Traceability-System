import { useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import { getAdminParticipants, getRoleChanges } from "../../../api";
import { roleLabel } from "../../../auth/roles";
import { useAuth } from "../../../auth/useAuth";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import AddressChip from "../../../components/AddressChip";
import Badge from "../../../components/Badge";
import Card from "../../../components/Card";
import Page from "../../../components/Page";
import Pager from "../../../components/Pager";
import RefreshButton from "../../../components/RefreshButton";
import Table from "../../../components/Table";
import TxLink from "../../../components/TxLink";
import { Loading, ErrorMessage } from "../../../components/State";
import { SelectInput } from "../../../components/form";
import { formatDate } from "../../../utils/format";
import { TEXT } from "../strings";

const T = TEXT.history;
const C = T.columns;
const lower = (a) => String(a || "").toLowerCase();

// Admin page for GET /admin/role-changes. ?address= shows one wallet.
export default function RoleHistory() {
  const { session } = useAuth();
  const [params, setParams] = useSearchParams();
  const address = lower(params.get("address"));
  const load = useLoad(["admin", "role-changes", address], () =>
    getRoleChanges({ address }).then((r) => r.changes),
  );
  const pages = usePages(load.data, address);
  // Names come from the directory, so the table needs no request per row.
  const directory = useLoad(["admin", "participants"], getAdminParticipants);
  const people = (directory.data && directory.data.participants) || [];
  const names = new Map(people.map((p) => [lower(p.address), p.name]));

  const who = (wallet) => (
    <AddressChip
      address={wallet}
      name={
        lower(wallet) === lower(session.address)
          ? T.you
          : names.get(lower(wallet))
      }
    />
  );
  const columns = [
    { key: "when", label: C.when, render: (c) => formatDate(c.at) },
    { key: "participant", label: C.participant, render: (c) => who(c.address) },
    { key: "role", label: C.role, render: (c) => roleLabel(c.role) },
    {
      key: "change",
      label: C.change,
      render: (c) =>
        c.action === "granted" ? (
          <Badge tone="success" dot>
            {T.granted}
          </Badge>
        ) : (
          <Badge tone="danger" dot>
            {T.revoked}
          </Badge>
        ),
    },
    { key: "by", label: C.by, render: (c) => who(c.by) },
    { key: "tx", label: C.tx, render: (c) => <TxLink hash={c.txHash} /> },
  ];

  const options = people.map((p) => ({
    value: lower(p.address),
    label: p.name || p.address,
  }));
  if (address && !names.has(address)) {
    options.unshift({ value: address, label: address });
  }

  return (
    <Page
      eyebrow={TEXT.role}
      title={T.title}
      intro={T.intro}
      actions={
        <RefreshButton loading={load.loading} onClick={load.reload}>
          {T.refresh}
        </RefreshButton>
      }
    >
      <Card title={T.table} count={pages.total} flush>
        <Box sx={{ maxWidth: 360, p: 2.5 }}>
          <SelectInput
            id="history-participant"
            label={T.filter}
            value={address}
            onChange={(value) =>
              setParams(value ? { address: value } : {}, { replace: true })
            }
            options={options}
            placeholder={T.everyone}
          />
        </Box>
        {load.loading && !load.data && (
          <Box sx={{ px: 2.5, pb: 2.5 }}>
            <Loading text={T.loading} />
          </Box>
        )}
        <ErrorMessage error={load.error} onRetry={load.reload} />
        {load.data && (
          <>
            <Table
              columns={columns}
              rows={pages.rows.map((c, i) => ({
                ...c,
                id: `${c.txHash}:${c.address}:${c.role}:${i}`,
              }))}
              emptyText={T.empty}
            />
            <Pager list={pages} />
          </>
        )}
      </Card>
    </Page>
  );
}
