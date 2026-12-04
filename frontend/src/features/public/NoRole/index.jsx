import { useState } from "react";
import { Navigate } from "react-router-dom";
import { getMyApplication } from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import { roleLabel } from "../../../auth/roles";
import { useAsync } from "../../../hooks/useAsync";
import { formatDay } from "../../../utils/format";
import Card from "../../../components/Card";
import Button from "../../../components/Button";
import FileLink from "../../../components/FileLink";
import { Loading, ErrorMessage } from "../../../components/State";
import ApplyForm from "../../signup/ApplyForm";
import { TEXT } from "../../signup/strings";
import PublicBar from "../PublicBar";
import "../../../forms/form-page.css";
import "./style.css";

const N = TEXT.noRole;
const S = TEXT.status;

function Facts({ application }) {
  return (
    <dl className="form-page__facts">
      <dt>{S.role}</dt>
      <dd>{roleLabel(application.role)}</dd>
      <dt>{S.sent}</dt>
      <dd>{formatDay(application.createdAt)}</dd>
      {application.licenseCertificate && (
        <>
          <dt>{S.licence}</dt>
          <dd>
            <FileLink file={application.licenseCertificate} />
          </dd>
        </>
      )}
      {application.reviewedAt && (
        <>
          <dt>{S.reviewed}</dt>
          <dd>{formatDay(application.reviewedAt)}</dd>
        </>
      )}
      {application.rejectionReason && (
        <>
          <dt>{S.reason}</dt>
          <dd>{application.rejectionReason}</dd>
        </>
      )}
    </dl>
  );
}

// A signed in wallet without a role: its latest application, or the form.
function Signup({ address, refreshSession, signOut }) {
  const load = useAsync(getMyApplication, `my-application:${address}`);
  const [applyAgain, setApplyAgain] = useState(false);
  const [starting, setStarting] = useState(false);

  // A new token carries the granted role, and the page then moves to the
  // app. If that fails, a new MetaMask sign-in does the same.
  async function start() {
    setStarting(true);
    if (!(await refreshSession())) signOut();
    setStarting(false);
  }

  if (load.loading && !load.data) return <Loading text={N.loading} />;
  if (load.error) return <ErrorMessage error={load.error} onRetry={load.reload} />;

  const application = load.data.application;
  const sent = () => {
    setApplyAgain(false);
    load.reload();
  };
  const role = application && roleLabel(application.role);

  if (application && application.status === "pending") {
    return (
      <Card title={S.pendingTitle}>
        <p>{S.pending(role)}</p>
        <Facts application={application} />
        <div className="form-page__links">
          <Button variant="secondary" onClick={load.reload}>
            {S.refresh}
          </Button>
        </div>
      </Card>
    );
  }

  if (application && application.status === "approved" && !applyAgain) {
    return (
      <Card title={S.approvedTitle}>
        <p>{S.approved(role)}</p>
        <Facts application={application} />
        <div className="form-page__links">
          <Button onClick={start} disabled={starting}>
            {starting ? S.starting : S.start}
          </Button>
        </div>
        <p className="form-page__hint">{S.approvedButNoRole}</p>
        <Button variant="secondary" onClick={() => setApplyAgain(true)}>
          {S.applyAgain}
        </Button>
      </Card>
    );
  }

  return (
    <>
      {application && application.status === "rejected" && (
        <Card title={S.rejectedTitle}>
          <p>{S.rejected(role)}</p>
          <Facts application={application} />
        </Card>
      )}
      <ApplyForm again={Boolean(application)} onSent={sent} />
    </>
  );
}

export default function NoRole() {
  const { session, signOut, refreshSession } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (session.activeRole) return <Navigate to="/app" replace />;

  return (
    <>
      <PublicBar />
      <main className="no-role">
        <Card page title={N.title}>
          <p>{N.intro}</p>
          <Button variant="secondary" onClick={signOut}>
            {N.signOut}
          </Button>
        </Card>
        <Signup
          address={session.address}
          refreshSession={refreshSession}
          signOut={signOut}
        />
      </main>
    </>
  );
}
