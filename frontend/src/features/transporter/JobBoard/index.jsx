import i18n, { t } from "../../../i18n";
import { Box, Paper, Typography } from "@mui/material";
import { getMyProfile, getTransporterJobs } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import Badge from "../../../components/Badge";
import BatchLink from "../../../components/BatchLink";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Notice from "../../../components/Notice";
import Page from "../../../components/Page";
import PendingNotice from "../../../components/PendingNotice";
import RefreshButton from "../../../components/RefreshButton";
import { Loading, ErrorMessage, EmptyState } from "../../../components/State";
import { formatDay } from "../../../utils/format";
import {
  outgoingRows,
  partyName,
  PENDING_KINDS,
  productLabel,
  RESERVE_KEY,
  reservePath,
} from "../jobs";

function Stop({ label, name }) {
  return (
    <Box
      sx={{
        px: 2,
        py: 1.5,
        borderRadius: "10px",
        bgcolor: "background.default",
      }}
    >
      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
        {label}
      </Typography>
      <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
        {name}
      </Typography>
    </Box>
  );
}

function JobCard({ job, unavailable }) {
  const notes = outgoingRows(job.outgoingDetails, job.stage);
  return (
    <Paper
      variant="outlined"
      component="article"
      sx={{ p: 2.5, borderRadius: "12px" }}
    >
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 1.25,
          mb: 1.5,
        }}
      >
        <BatchLink batchId={job.batchId} size={18} />
        <Badge>{productLabel(job.stage)}</Badge>
        {job.createdAt && (
          <Typography
            variant="body2"
            sx={{ ml: "auto", color: "text.secondary" }}
          >
            {t("transporter.job.listed")} {formatDay(job.createdAt)}
          </Typography>
        )}
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            sm: "minmax(0, 1fr) auto minmax(0, 1fr)",
          },
          alignItems: "center",
          gap: 1.25,
        }}
      >
        <Stop label={t("transporter.job.from")} name={partyName(job.source)} />
        <Box
          component="span"
          aria-hidden
          sx={{
            display: { xs: "none", sm: "inline" },
            color: "text.secondary",
          }}
        >
          {i18n.dir() === "rtl" ? "←" : "→"}
        </Box>
        <Stop
          label={t("transporter.job.to")}
          name={partyName(job.destination)}
        />
      </Box>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          mt: 2,
        }}
      >
        <Typography
          variant="body2"
          sx={{ flex: "1 1 16rem", color: "text.secondary" }}
        >
          {notes.length > 0
            ? `${t("transporter.job.senderNotes")}: ${notes
                .map((r) => `${r.label}: ${r.value}`)
                .join(" · ")}`
            : t("transporter.job.noSenderNotes")}
        </Typography>
        {unavailable || job.reservationBlocked ? (
          <Button disabled>{t("transporter.board.reserve")}</Button>
        ) : (
          <Button to={reservePath(job.batchId)}>
            {t("transporter.board.reserve")}
          </Button>
        )}
      </Box>
      {job.reservationBlocked && (
        <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
          {t("transporter.board.blocked")}
        </Typography>
      )}
    </Paper>
  );
}

export default function JobBoard() {
  const jobs = useLoad(["jobs", "open"], getTransporterJobs);
  // Reserving answers 409 for an unavailable transporter. Saying so here
  // saves a trip to the reserve page. If this fails, the reservation still
  // gives the same message.
  const me = useLoad(["me", "profile"], getMyProfile);
  const unavailable = me.data && me.data.profile.availability === "unavailable";
  const list = jobs.data ? jobs.data.jobs : [];

  return (
    <Page
      eyebrow={t("transporter.role")}
      title={t("transporter.board.title")}
      intro={t("transporter.board.intro")}
      actions={
        <RefreshButton loading={jobs.loading} onClick={jobs.reload}>
          {t("transporter.refresh")}
        </RefreshButton>
      }
    >
      <PendingNotice kinds={PENDING_KINDS} only={RESERVE_KEY} blocked />
      {unavailable && (
        <Notice
          action={
            <Button variant="secondary" size="small" to="/settings">
              {t("transporter.board.toSettings")}
            </Button>
          }
        >
          {t("transporter.board.unavailable")}
        </Notice>
      )}
      {jobs.loading && !jobs.data && (
        <Loading text={t("transporter.board.loading")} />
      )}
      <ErrorMessage error={jobs.error} onRetry={jobs.reload} />
      {jobs.data && (
        <Card title={t("transporter.board.open")} count={list.length}>
          {list.length === 0 ? (
            <EmptyState>{t("transporter.board.empty")}</EmptyState>
          ) : (
            <Box sx={{ display: "grid", gap: 2 }}>
              {list.map((job) => (
                <JobCard key={job.id} job={job} unavailable={unavailable} />
              ))}
            </Box>
          )}
        </Card>
      )}
    </Page>
  );
}
