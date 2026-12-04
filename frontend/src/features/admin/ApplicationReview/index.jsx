import { useState } from "react";
import { useParams } from "react-router-dom";
import {
  approveApplication,
  getApplications,
  prepareApproval,
  readableError,
  rejectApplication,
} from "../../../api";
import { roleLabel } from "../../../auth/roles";
import { PROFILE_DETAILS } from "../../../forms/profileFields";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import FileLink from "../../../components/FileLink";
import KvList from "../../../components/KvList";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import ParticipantName from "../../../components/ParticipantName";
import PendingNotice from "../../../components/PendingNotice";
import SuccessScreen from "../../../components/SuccessScreen";
import TxProgress from "../../../components/TxProgress";
import { Loading, ErrorMessage } from "../../../components/State";
import { FormFooter, TextInput } from "../../../components/form";
import { formatDay } from "../../../utils/format";
import ApplicationStatus from "../ApplicationStatus";
import { ADMIN_PENDING, APPROVE_KEY } from "../paths";
import { TEXT as ADMIN } from "../strings";
import { TEXT } from "../../signup/strings";

const T = TEXT.review;

// The payload keeps the id, so a failed save is retried for the same
// application; name and role are only for the texts.
const prepare = (payload) => prepareApproval(payload.id);
const save = (payload, txHash) => approveApplication(payload.id, txHash);

function Applicant({ application: a }) {
  const p = a.profile;
  const labels = Object.fromEntries(
    (PROFILE_DETAILS[a.role] || []).map((f) => [f.name, f.label]),
  );
  const details = Object.entries(p.details || {}).map(([key, value]) => ({
    label: labels[key] || key,
    value: String(value),
  }));
  return (
    <Card title={T.applicant}>
      <KvList
        labelWidth={180}
        rows={[
          { label: T.role, value: roleLabel(a.role) },
          { label: T.status, value: <ApplicationStatus status={a.status} /> },
          { label: T.sent, value: formatDay(a.createdAt) },
          { label: T.wallet, value: a.address, mono: true },
          { label: T.name, value: p.name || T.none },
          { label: T.location, value: p.location || T.none },
          { label: T.contactPhone, value: p.contactPhone || T.none },
          { label: T.email, value: p.email || T.none },
          { label: T.postal, value: p.address || T.none },
          ...details,
          {
            label: T.licence,
            value: a.licenseCertificate ? (
              <FileLink file={a.licenseCertificate} />
            ) : (
              T.none
            ),
          },
          a.reviewedBy && {
            label: T.reviewedBy,
            value: <ParticipantName address={a.reviewedBy} />,
          },
          a.rejectionReason && { label: T.reason, value: a.rejectionReason },
        ]}
      />
    </Card>
  );
}

// Approve (prepare, sign, approve) or reject with a reason, which needs no
// transaction.
function Decision({ application, flow, onRejected, reload }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const pending = flow.pending;
  const locked = flow.busy || sending;

  async function approve() {
    const result = await flow.run({
      id: application.id,
      name: application.profile.name,
      role: application.role,
    });
    if (!result) reload();
  }

  async function reject() {
    if (!reason.trim()) return setError(T.needReason);
    setSending(true);
    setError("");
    try {
      await rejectApplication(application.id, reason.trim());
      onRejected();
    } catch (err) {
      const readable = readableError(err);
      setError(readable.fieldErrors.reason || readable.message);
      setSending(false);
    }
  }

  return (
    <Card title={T.decision}>
      {!pending && (
        <>
          <TextInput
            id="reject-reason"
            type="textarea"
            label={T.rejectReason}
            hint={T.rejectHint}
            error={error}
            value={reason}
            onChange={setReason}
            disabled={locked}
            inputProps={{ maxLength: 1000 }}
          />
          <FormFooter note={ADMIN.form.note}>
            <Button variant="dangerOutline" onClick={reject} disabled={locked}>
              {sending ? T.rejecting : T.reject}
            </Button>
            <Button onClick={approve} disabled={locked}>
              {flow.busy ? T.working : T.approve}
            </Button>
          </FormFooter>
        </>
      )}
      <TxProgress flow={flow} />
    </Card>
  );
}

export default function ApplicationReview() {
  const { id } = useParams();
  // There is no route for one application.
  const load = useLoad(["admin", "applications"], () =>
    getApplications().then((r) => r.applications),
  );
  const flow = useTxFlow({ key: APPROVE_KEY, prepare, save });
  const [rejected, setRejected] = useState(false);

  const pending = flow.pending;
  const pendingHere = pending && String(pending.payload.id) === String(id);
  const back = { to: "/admin/applications", label: T.back };
  const header = { eyebrow: ADMIN.role, title: T.title, back };
  const backButton = <Button to={back.to}>{back.label}</Button>;
  const application =
    load.data && load.data.find((a) => String(a.id) === String(id));

  if (flow.step === "done") {
    // The application is the one on this page, whichever way it was saved.
    const done = (flow.result && flow.result.application) || application;
    return (
      <SuccessScreen
        title={T.approvedTitle}
        text={done && T.approvedDone(done.profile.name, roleLabel(done.role))}
        actions={backButton}
      />
    );
  }
  if (rejected && application) {
    return (
      <SuccessScreen
        title={T.rejectedTitle}
        text={T.rejectedDone(application.profile.name)}
        actions={backButton}
      />
    );
  }

  // Another approval still needs saving; that comes first.
  if (pending && !pendingHere) {
    return (
      <Page {...header}>
        <PendingNotice kinds={ADMIN_PENDING} only={APPROVE_KEY} blocked />
      </Page>
    );
  }

  if (load.loading && !application) return <Loading text={T.loading} />;
  if (load.error && !application) {
    return <ErrorMessage error={load.error} onRetry={load.reload} />;
  }
  if (!application) return <MessagePage {...header} text={T.notFound} />;

  return (
    <Page {...header}>
      <Applicant application={application} />
      {(application.status === "pending" || pendingHere || flow.busy) && (
        <Decision
          application={application}
          flow={flow}
          onRejected={() => {
            setRejected(true);
            load.reload();
          }}
          reload={load.reload}
        />
      )}
    </Page>
  );
}
