import { t } from "../../../i18n";
import { placeOnly } from "../../../forms/LocationField/location";
import { useState } from "react";
import { Box } from "@mui/material";
import { getAdminParticipants } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import FileLink from "../../../components/FileLink";
import Page from "../../../components/Page";
import Pager from "../../../components/Pager";
import RefreshButton from "../../../components/RefreshButton";
import RoleBadges from "../../../components/RoleBadges";
import Table from "../../../components/Table";
import WalletName from "../../../components/WalletName";
import Availability from "../../../components/Availability";
import { Loading, ErrorMessage } from "../../../components/State";
import { SearchInput } from "../../../components/form";
import { participantPath, registerPath, revokePath } from "../paths";
import { matchesParticipant } from "../search";

const COLUMNS = [
  {
    key: "name",
    get label() {
      return t("admin.directory.columns.name");
    },
    render: (p) => (
      <WalletName
        address={p.address}
        name={p.name || t("admin.directory.noName")}
        to={participantPath(p.address)}
      />
    ),
  },
  {
    key: "location",
    get label() {
      return t("admin.directory.columns.location");
    },
    render: (p) => placeOnly(p.location),
  },
  {
    key: "roles",
    get label() {
      return t("admin.directory.columns.roles");
    },
    render: (p) => (
      <RoleBadges roles={p.roles} none={t("admin.directory.noRoles")} />
    ),
  },
  {
    key: "availability",
    get label() {
      return t("admin.directory.columns.availability");
    },
    render: (p) => <Availability value={p.availability} />,
  },
  {
    key: "licence",
    get label() {
      return t("admin.directory.columns.licence");
    },
    render: (p) =>
      p.licenseCertificate ? <FileLink file={p.licenseCertificate} /> : "",
  },
  {
    key: "actions",
    label: "",
    get hidden() {
      return t("app.actions");
    },
    align: "right",
    render: (p) => (
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
        <Button size="small" variant="secondary" to={registerPath(p.address)}>
          {t("admin.directory.addRole")}
        </Button>
        {p.roles.length > 0 && (
          <Button
            size="small"
            variant="dangerOutline"
            to={revokePath(p.address)}
          >
            {t("admin.directory.revokeAny")}
          </Button>
        )}
      </Box>
    ),
  },
];

// The admin's participant directory from GET /admin/participants.
export default function Participants() {
  const load = useLoad(["admin", "participants"], getAdminParticipants);
  const [query, setQuery] = useState("");
  const all = (load.data && load.data.participants) || [];
  const pages = usePages(
    all.filter((p) => matchesParticipant(p, query)),
    query,
  );

  return (
    <Page
      eyebrow={t("admin.role")}
      title={t("admin.directory.title")}
      intro={t("admin.directory.intro")}
      actions={
        <>
          <RefreshButton loading={load.loading} onClick={load.reload}>
            {t("admin.directory.refresh")}
          </RefreshButton>
          <Button to="/admin/participants/new">
            {t("admin.directory.register")}
          </Button>
        </>
      }
    >
      {load.loading && !load.data && (
        <Loading text={t("admin.directory.loading")} />
      )}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <Card
          title={t("admin.directory.table")}
          count={all.length}
          flush
          action={
            <SearchInput
              id="participant-search"
              label={t("admin.directory.search")}
              value={query}
              onChange={setQuery}
            />
          }
        >
          <Table
            columns={COLUMNS}
            rows={pages.rows.map((p) => ({ ...p, id: p.address }))}
            emptyText={
              all.length
                ? t("admin.directory.noMatch")
                : t("admin.directory.empty")
            }
          />
          <Pager list={pages} />
        </Card>
      )}
    </Page>
  );
}
