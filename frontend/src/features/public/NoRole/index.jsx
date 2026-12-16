import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router-dom";
import { getMyApplication } from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import FileLink from "../../../components/FileLink";
import FileLinks from "../../../components/FileLinks";
import KvList from "../../../components/KvList";
import { Loading, ErrorMessage } from "../../../components/State";
import { useLoad } from "../../../hooks/useLoad";
import { dateLocale } from "../../../i18n";
import { formatDay, shortAddress } from "../../../utils/format";
import ApplyForm from "../../signup/ApplyForm";
import CenterPage from "../CenterPage";

function Facts({ application: a }) {
  const { t, i18n } = useTranslation();
  const day = (value) => formatDay(value, dateLocale(i18n.language));
  return (
    <KvList
      rows={[
        { label: t("application.role"), value: t(`roles.${a.role}`) },
        { label: t("application.sent"), value: day(a.createdAt) },
        a.licenseCertificate && {
          label: t("application.licence"),
          value: <FileLink file={a.licenseCertificate} />,
        },
        a.certificateFiles &&
          a.certificateFiles.length > 0 && {
            label: t("application.certificates"),
            value: <FileLinks files={a.certificateFiles} />,
          },
        a.reviewedAt && {
          label: t("application.reviewed"),
          value: day(a.reviewedAt),
        },
        a.rejectionReason && {
          label: t("application.reason"),
          value: <bdi>{a.rejectionReason}</bdi>,
        },
      ]}
    />
  );
}

function Status({ title, text, application, children }) {
  return (
    <Card title={title}>
      <Typography sx={{ mb: 1 }}>{text}</Typography>
      <Facts application={application} />
      {children}
    </Card>
  );
}

// A signed in wallet without a role: its latest application, or the form.
function Signup({ address, refreshSession, signOut }) {
  const { t } = useTranslation();
  const load = useLoad(["me", "application", address], getMyApplication);
  const [applyAgain, setApplyAgain] = useState(false);
  const [starting, setStarting] = useState(false);

  // A new token carries the granted role, and the page then moves to the
  // app. If that fails, a new MetaMask sign-in does the same.
  async function start() {
    setStarting(true);
    if (!(await refreshSession())) signOut();
    setStarting(false);
  }

  if (load.loading && !load.data) {
    return <Loading text={t("noRole.loading")} />;
  }
  if (!load.data) {
    return (
      <ErrorMessage
        error={load.error}
        onRetry={load.reload}
        retryText={t("tryAgain")}
      />
    );
  }

  const application = load.data.application;
  const status = application && application.status;
  const role = application && t(`roles.${application.role}`);

  if (status === "pending") {
    return (
      <Status
        title={t("application.pendingTitle")}
        text={t("application.pending", { role })}
        application={application}
      >
        <Button
          variant="secondary"
          onClick={load.reload}
          disabled={load.loading}
          sx={{ mt: 2 }}
        >
          {t("application.refresh")}
        </Button>
      </Status>
    );
  }

  if (status === "approved" && !applyAgain) {
    return (
      <Status
        title={t("application.approvedTitle")}
        text={t("application.approved", { role })}
        application={application}
      >
        <Button onClick={start} disabled={starting} sx={{ mt: 2 }}>
          {starting ? t("application.starting") : t("application.start")}
        </Button>
        <Typography variant="body2" sx={{ my: 2, color: "text.secondary" }}>
          {t("application.approvedButNoRole")}
        </Typography>
        <Button variant="secondary" onClick={() => setApplyAgain(true)}>
          {t("application.applyAgain")}
        </Button>
      </Status>
    );
  }

  return (
    <>
      {status === "rejected" && (
        <Status
          title={t("application.rejectedTitle")}
          text={t("application.rejected", { role })}
          application={application}
        />
      )}
      <ApplyForm
        again={Boolean(application)}
        onSent={() => {
          setApplyAgain(false);
          load.reload();
        }}
      />
    </>
  );
}

export default function NoRole() {
  const { t } = useTranslation();
  const { session, signOut, refreshSession } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (session.activeRole) return <Navigate to="/app" replace />;

  return (
    <CenterPage width={760} account={false}>
      <div>
        <Typography
          variant="mono"
          component="p"
          title={session.address}
          sx={{ fontSize: 13, color: "ui.faintText" }}
        >
          <bdi>{shortAddress(session.address)}</bdi>
        </Typography>
        <Typography variant="h1" sx={{ my: 1 }}>
          {t("noRole.title")}
        </Typography>
        <Typography sx={{ color: "text.secondary" }}>
          {t("noRole.intro")}
        </Typography>
        <Box sx={{ mt: 2 }}>
          <Button variant="secondary" size="small" onClick={signOut}>
            {t("noRole.signOut")}
          </Button>
        </Box>
      </div>
      <Signup
        address={session.address}
        refreshSession={refreshSession}
        signOut={signOut}
      />
    </CenterPage>
  );
}
