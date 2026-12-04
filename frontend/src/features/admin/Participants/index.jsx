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
import { TEXT } from "../strings";

const T = TEXT.directory;
const C = T.columns;

const COLUMNS = [
  {
    key: "name",
    label: C.name,
    render: (p) => (
      <WalletName
        address={p.address}
        name={p.name || T.noName}
        to={participantPath(p.address)}
      />
    ),
  },
  { key: "location", label: C.location, render: (p) => p.location || "" },
  {
    key: "roles",
    label: C.roles,
    render: (p) => <RoleBadges roles={p.roles} none={T.noRoles} />,
  },
  {
    key: "availability",
    label: C.availability,
    render: (p) => <Availability value={p.availability} />,
  },
  {
    key: "licence",
    label: C.licence,
    render: (p) =>
      p.licenseCertificate ? <FileLink file={p.licenseCertificate} /> : "",
  },
  {
    key: "actions",
    label: "",
    hidden: "Actions",
    align: "right",
    render: (p) => (
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
        <Button size="small" variant="secondary" to={registerPath(p.address)}>
          {T.addRole}
        </Button>
        {p.roles.length > 0 && (
          <Button
            size="small"
            variant="dangerOutline"
            to={revokePath(p.address)}
          >
            {T.revokeAny}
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
      eyebrow={TEXT.role}
      title={T.title}
      intro={T.intro}
      actions={
        <>
          <RefreshButton loading={load.loading} onClick={load.reload}>
            {T.refresh}
          </RefreshButton>
          <Button to="/admin/participants/new">{T.register}</Button>
        </>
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
              id="participant-search"
              label={T.search}
              value={query}
              onChange={setQuery}
            />
          }
        >
          <Table
            columns={COLUMNS}
            rows={pages.rows.map((p) => ({ ...p, id: p.address }))}
            emptyText={all.length ? T.noMatch : T.empty}
          />
          <Pager list={pages} />
        </Card>
      )}
    </Page>
  );
}
