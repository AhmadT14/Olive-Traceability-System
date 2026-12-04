import { Box, Typography } from "@mui/material";
import { useParams } from "react-router-dom";
import { getAdminParticipants, getParticipantEvents } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import Availability from "../../../components/Availability";
import Badge from "../../../components/Badge";
import BatchLink from "../../../components/BatchLink";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import CardGrid from "../../../components/CardGrid";
import FileLink from "../../../components/FileLink";
import IntegrityBadge from "../../../components/IntegrityBadge";
import KvList from "../../../components/KvList";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import Pager from "../../../components/Pager";
import RoleBadges from "../../../components/RoleBadges";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDate } from "../../../utils/format";
import { registerPath, revokePath, roleHistoryPath } from "../paths";
import SignOutWallet from "../SignOutWallet";
import { TEXT } from "../strings";

const T = TEXT.participant;
const D = TEXT.directory;
const C = T.columns;

const COLUMNS = [
  {
    key: "batch",
    label: C.batch,
    render: (e) => <BatchLink batchId={e.batchId} />,
  },
  {
    key: "step",
    label: C.step,
    render: (e) => T.events[e.eventName] || e.eventName,
  },
  { key: "date", label: C.date, render: (e) => formatDate(e.at) },
  {
    key: "integrity",
    label: C.integrity,
    render: (e) =>
      e.integrity ? (
        <IntegrityBadge status={e.integrity} />
      ) : (
        <Badge>{T.noRecord}</Badge>
      ),
  },
];

// One participant: its profile, its roles and every step it recorded.
export default function ParticipantDetail() {
  const { address } = useParams();
  const directory = useLoad(["admin", "participants"], getAdminParticipants);
  const steps = useLoad(["admin", "participant-events", address], () =>
    getParticipantEvents(address).then((r) => r.events),
  );
  const pages = usePages(steps.data, address);
  const back = { to: "/admin/participants", label: T.back };
  const p =
    directory.data &&
    directory.data.participants.find(
      (x) => x.address.toLowerCase() === address.toLowerCase(),
    );

  if (directory.loading && !p) return <Loading text={T.loading} />;
  if (directory.error && !p) {
    return <ErrorMessage error={directory.error} onRetry={directory.reload} />;
  }
  if (!p) {
    return (
      <MessagePage
        eyebrow={TEXT.role}
        title={D.title}
        back={back}
        text={T.notFound}
      />
    );
  }

  const name = p.name || D.noName;
  return (
    <Page
      eyebrow={TEXT.role}
      title={name}
      back={back}
      actions={
        <>
          <Button variant="secondary" to={roleHistoryPath(p.address)}>
            {D.history}
          </Button>
          <Button variant="secondary" to={registerPath(p.address)}>
            {D.addRole}
          </Button>
          {p.roles.length > 0 && (
            <Button variant="dangerOutline" to={revokePath(p.address)}>
              {D.revokeAny}
            </Button>
          )}
        </>
      }
    >
      <CardGrid>
        <Card title={T.profile}>
          <KvList
            rows={[
              { label: T.wallet, value: p.address, mono: true },
              { label: T.location, value: p.location || T.none },
              {
                label: T.availability,
                value: <Availability value={p.availability} />,
              },
              {
                label: T.licence,
                value: p.licenseCertificate ? (
                  <FileLink file={p.licenseCertificate} />
                ) : (
                  T.none
                ),
              },
            ]}
          />
        </Card>
        <Card title={T.access}>
          <KvList
            rows={[
              {
                label: T.roles,
                value: <RoleBadges roles={p.roles} none={D.noRoles} />,
              },
            ]}
          />
          <Typography variant="body2" sx={{ my: 1.5, color: "text.secondary" }}>
            {T.signOut}
          </Typography>
          <SignOutWallet address={p.address} name={name} />
        </Card>
      </CardGrid>
      <Card title={T.steps} count={pages.total} flush>
        {(steps.error || (steps.loading && !steps.data)) && (
          <Box sx={{ p: 2.5 }}>
            {steps.loading && <Loading text={T.stepsLoading} />}
            <ErrorMessage error={steps.error} onRetry={steps.reload} />
          </Box>
        )}
        {steps.data && (
          <>
            <Table
              columns={COLUMNS}
              rows={pages.rows.map((e) => ({
                ...e,
                id: `${e.txHash}-${e.eventName}`,
              }))}
              emptyText={T.noSteps}
            />
            <Pager list={pages} />
          </>
        )}
      </Card>
    </Page>
  );
}
