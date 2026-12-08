import { t } from "../../../i18n";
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
          ? t("admin.history.you")
          : names.get(lower(wallet))
      }
    />
  );
  const columns = [
    {
      key: "when",
      label: t("admin.history.columns.when"),
      render: (c) => formatDate(c.at),
    },
    {
      key: "participant",
      label: t("admin.history.columns.participant"),
      render: (c) => who(c.address),
    },
    {
      key: "role",
      label: t("admin.history.columns.role"),
      render: (c) => roleLabel(c.role),
    },
    {
      key: "change",
      label: t("admin.history.columns.change"),
      render: (c) =>
        c.action === "granted" ? (
          <Badge tone="success" dot>
            {t("admin.history.granted")}
          </Badge>
        ) : (
          <Badge tone="danger" dot>
            {t("admin.history.revoked")}
          </Badge>
        ),
    },
    {
      key: "by",
      label: t("admin.history.columns.by"),
      render: (c) => who(c.by),
    },
    {
      key: "tx",
      label: t("admin.history.columns.tx"),
      render: (c) => <TxLink hash={c.txHash} />,
    },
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
      eyebrow={t("admin.role")}
      title={t("admin.history.title")}
      intro={t("admin.history.intro")}
      actions={
        <RefreshButton loading={load.loading} onClick={load.reload}>
          {t("admin.history.refresh")}
        </RefreshButton>
      }
    >
      <Card title={t("admin.history.table")} count={pages.total} flush>
        <Box sx={{ maxWidth: 360, p: 2.5 }}>
          <SelectInput
            id="history-participant"
            label={t("admin.history.filter")}
            value={address}
            onChange={(value) =>
              setParams(value ? { address: value } : {}, { replace: true })
            }
            options={options}
            placeholder={t("admin.history.everyone")}
          />
        </Box>
        {load.loading && !load.data && (
          <Box sx={{ px: 2.5, pb: 2.5 }}>
            <Loading text={t("admin.history.loading")} />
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
              emptyText={t("admin.history.empty")}
            />
            <Pager list={pages} />
          </>
        )}
      </Card>
    </Page>
  );
}
