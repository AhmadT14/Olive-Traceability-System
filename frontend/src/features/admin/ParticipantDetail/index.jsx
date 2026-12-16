import { t } from "../../../i18n";
import { placeOnly } from "../../../forms/LocationField/location";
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
import FileLinks from "../../../components/FileLinks";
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

const COLUMNS = [
  {
    key: "batch",
    get label() {
      return t("admin.participant.columns.batch");
    },
    render: (e) => <BatchLink batchId={e.batchId} />,
  },
  {
    key: "step",
    get label() {
      return t("admin.participant.columns.step");
    },
    render: (e) => t(`admin.participant.events.${e.eventName}`) || e.eventName,
  },
  {
    key: "date",
    get label() {
      return t("admin.participant.columns.date");
    },
    render: (e) => formatDate(e.at),
  },
  {
    key: "integrity",
    get label() {
      return t("admin.participant.columns.integrity");
    },
    render: (e) =>
      e.integrity ? (
        <IntegrityBadge status={e.integrity} />
      ) : (
        <Badge>{t("admin.participant.noRecord")}</Badge>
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
  const back = {
    to: "/admin/participants",
    label: t("admin.participant.back"),
  };
  const p =
    directory.data &&
    directory.data.participants.find(
      (x) => x.address.toLowerCase() === address.toLowerCase(),
    );

  if (directory.loading && !p)
    return <Loading text={t("admin.participant.loading")} />;
  if (directory.error && !p) {
    return <ErrorMessage error={directory.error} onRetry={directory.reload} />;
  }
  if (!p) {
    return (
      <MessagePage
        eyebrow={t("admin.role")}
        title={t("admin.directory.title")}
        back={back}
        text={t("admin.participant.notFound")}
      />
    );
  }

  const name = p.name || t("admin.directory.noName");
  return (
    <Page
      eyebrow={t("admin.role")}
      title={name}
      back={back}
      actions={
        <>
          <Button variant="secondary" to={roleHistoryPath(p.address)}>
            {t("admin.directory.history")}
          </Button>
          <Button variant="secondary" to={registerPath(p.address)}>
            {t("admin.directory.addRole")}
          </Button>
          {p.roles.length > 0 && (
            <Button variant="dangerOutline" to={revokePath(p.address)}>
              {t("admin.directory.revokeAny")}
            </Button>
          )}
        </>
      }
    >
      <CardGrid>
        <Card title={t("admin.participant.profile")}>
          <KvList
            rows={[
              {
                label: t("admin.participant.wallet"),
                value: p.address,
                mono: true,
              },
              {
                label: t("admin.participant.location"),
                value: placeOnly(p.location) || t("admin.participant.none"),
              },
              {
                label: t("admin.participant.availability"),
                value: <Availability value={p.availability} />,
              },
              {
                label: t("admin.participant.licence"),
                value: p.licenseCertificate ? (
                  <FileLink file={p.licenseCertificate} />
                ) : (
                  t("admin.participant.none")
                ),
              },
              {
                label: t("admin.participant.certificates"),
                value: (
                  <FileLinks
                    files={p.certificateFiles}
                    none={t("admin.participant.none")}
                  />
                ),
              },
            ]}
          />
        </Card>
        <Card title={t("admin.participant.access")}>
          <KvList
            rows={[
              {
                label: t("admin.participant.roles"),
                value: (
                  <RoleBadges
                    roles={p.roles}
                    none={t("admin.directory.noRoles")}
                  />
                ),
              },
            ]}
          />
          <Typography variant="body2" sx={{ my: 1.5, color: "text.secondary" }}>
            {t("admin.participant.signOut")}
          </Typography>
          <SignOutWallet address={p.address} name={name} />
        </Card>
      </CardGrid>
      <Card title={t("admin.participant.steps")} count={pages.total} flush>
        {(steps.error || (steps.loading && !steps.data)) && (
          <Box sx={{ p: 2.5 }}>
            {steps.loading && (
              <Loading text={t("admin.participant.stepsLoading")} />
            )}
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
              emptyText={t("admin.participant.noSteps")}
            />
            <Pager list={pages} />
          </>
        )}
      </Card>
    </Page>
  );
}
