import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  approveApplication,
  getApplications,
  prepareApproval,
  readableError,
  rejectApplication,
} from "../../../api";
import { useAsync } from "../../../hooks/useAsync";
import { useTxFlow } from "../../../wallet/useTxFlow";
import { roleLabel } from "../../../auth/roles";
import { PROFILE_DETAILS } from "../../../forms/profileFields";
import Card from "../../../components/Card";
import Field from "../../../components/Field";
import Button from "../../../components/Button";
import FileLink from "../../../components/FileLink";
import ParticipantName from "../../../components/ParticipantName";
import TxProgress from "../../../components/TxProgress";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDay } from "../../../utils/format";
import { ApplicationStatus } from "../Applications";
import { reviewPath } from "../paths";
import { TEXT } from "../../signup/strings";
import "../../../forms/form-page.css";
import "./style.css";

const T = TEXT.review;
const APPROVE_KEY = "admin-approve";

// The payload keeps the id, so a failed save is retried for the same
// application; name and role are only for the texts.
const prepare = (payload) => prepareApproval(payload.id);
const save = (payload, txHash) => approveApplication(payload.id, txHash);

async function loadApplication(id) {
  const { applications } = await getApplications();
  return applications.find((a) => String(a.id) === String(id)) || null;
}

// Details labels for the applied role, falling back to the raw key.
function detailRows(role, details) {
  const labels = Object.fromEntries(
    // The form labels end with " *" (required); not needed when reading.
    (PROFILE_DETAILS[role] || []).map((f) => [
      f.name,
      f.label.replace(/ \*$/, ""),
    ]),
  );
  return Object.entries(details || {})
    .filter(([, value]) => value !== null && value !== "")
    .map(([key, value]) => [labels[key] || key, String(value)]);
}

function Profile({ application }) {
  const p = application.profile;
  const rows = [
    [T.name, p.name],
    [T.location, p.location],
    [T.contactPhone, p.contactPhone],
    [T.email, p.email],
    [T.postal, p.address],
  ];
  const details = detailRows(application.role, p.details);
  return (
    <dl className="form-page__facts">
      <dt>{T.role}</dt>
      <dd>{roleLabel(application.role)}</dd>
      <dt>{T.status}</dt>
      <dd>
        <ApplicationStatus status={application.status} />
      </dd>
      <dt>{T.sent}</dt>
      <dd>{formatDay(application.createdAt)}</dd>
      <dt>{T.wallet}</dt>
      <dd className="review__wallet">{application.address}</dd>
      {rows.map(([label, value]) => (
        <FactRow key={label} label={label} value={value || T.none} />
      ))}
      {details.map(([label, value]) => (
        <FactRow key={label} label={label} value={value} />
      ))}
      <FactRow
        label={T.licence}
        value={
          application.licenseCertificate ? (
            <FileLink file={application.licenseCertificate} />
          ) : (
            T.none
          )
        }
      />
      {application.reviewedBy && (
        <>
          <dt>{T.reviewedBy}</dt>
          <dd>
            <ParticipantName address={application.reviewedBy} />
          </dd>
        </>
      )}
      {application.rejectionReason && (
        <FactRow label={T.reason} value={application.rejectionReason} />
      )}
    </dl>
  );
}

function FactRow({ label, value }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function RejectForm({ application, onRejected, disabled }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!reason.trim()) {
      setError(T.needReason);
      return;
    }
    setSending(true);
    setError(null);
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
    <form onSubmit={submit} noValidate className="review__reject">
      <h2 className="review__heading">{T.rejectTitle}</h2>
      <Field
        label={T.rejectReason}
        name="reject-reason"
        hint={T.rejectHint}
        error={error}
      >
        <textarea
          id="reject-reason"
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          disabled={disabled || sending}
        />
      </Field>
      <Button type="submit" variant="danger" disabled={disabled || sending}>
        {sending ? T.rejecting : T.reject}
      </Button>
    </form>
  );
}

// One application: approve (prepare, sign, approve) or reject with a reason.
export default function ApplicationReview() {
  const { id } = useParams();
  const load = useAsync(() => loadApplication(id), `application:${id}`);
  const flow = useTxFlow({ key: APPROVE_KEY, prepare, save });
  const [rejected, setRejected] = useState(false);

  const pending = flow.pending;
  const pendingHere = pending && String(pending.payload.id) === String(id);
  const back = (
    <Link to="/admin/applications" className="review__back">
      {T.back}
    </Link>
  );

  if (flow.step === "done" && flow.result) {
    const done = flow.result.application;
    return (
      <Card page title={T.approvedTitle}>
        <p>{T.approvedDone(done.profile.name, roleLabel(done.role))}</p>
        <div className="form-page__links">{back}</div>
      </Card>
    );
  }

  // Another approval still needs saving; that comes first.
  if (pending && !pendingHere) {
    return (
      <Card page title={T.title}>
        <p>{T.pending(pending.payload.name)}</p>
        <div className="form-page__links">
          <Link to={reviewPath(pending.payload.id)}>{T.title}</Link>
        </div>
      </Card>
    );
  }

  if (load.loading && !load.data) return <Loading text={T.loading} />;
  if (load.error) {
    return <ErrorMessage error={load.error} onRetry={load.reload} />;
  }
  const application = load.data;
  if (!application) {
    return (
      <Card page title={T.title}>
        <p>{T.notFound}</p>
        <div className="form-page__links">{back}</div>
      </Card>
    );
  }

  if (rejected) {
    return (
      <Card page title={T.rejectedTitle}>
        <p>{T.rejectedDone(application.profile.name)}</p>
        <div className="form-page__links">{back}</div>
      </Card>
    );
  }

  const open = application.status === "pending" || pendingHere;
  const locked = flow.busy || Boolean(pending);

  async function approve() {
    const result = await flow.run({
      id: application.id,
      name: application.profile.name,
      role: application.role,
    });
    if (!result) load.reload();
  }

  return (
    <Card page title={T.title}>
      <Profile application={application} />
      {open && !pending && (
        <div className="form-page__links">
          <Button onClick={approve} disabled={locked}>
            {locked ? T.working : T.approve}
          </Button>
        </div>
      )}
      <TxProgress flow={flow} />
      {open && !pendingHere && (
        <RejectForm
          application={application}
          onRejected={() => setRejected(true)}
          disabled={locked}
        />
      )}
      <div className="form-page__links">{back}</div>
    </Card>
  );
}
