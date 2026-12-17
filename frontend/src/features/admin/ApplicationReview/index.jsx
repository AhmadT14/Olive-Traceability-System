import { t } from "../../../i18n";
import {
  placeOnly,
  pointOf,
  showPoint,
} from "../../../forms/LocationField/location";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../../../auth/useAuth";
import { shortAddress } from "../../../utils/format";
import {
  approveApplication,
  getApplications,
  prepareApproval,
  readableError,
  rejectApplication,
} from "../../../api";
import { roleLabel } from "../../../auth/roles";
import { categoryText } from "../../../forms/categories";
import { PROFILE_DETAILS } from "../../../forms/profileFields";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import FileLink from "../../../components/FileLink";
import FileLinks from "../../../components/FileLinks";
import KvList from "../../../components/KvList";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import PendingNotice from "../../../components/PendingNotice";
import SuccessScreen from "../../../components/SuccessScreen";
import TxProgress from "../../../components/TxProgress";
import { Loading, ErrorMessage } from "../../../components/State";
import { FormFooter, TextInput } from "../../../components/form";
import { formatDay } from "../../../utils/format";
import ApplicationStatus from "../ApplicationStatus";
import { ADMIN_PENDING, APPROVE_KEY } from "../paths";

// The payload keeps the id, so a failed save is retried for the same
// application; name and role are only for the texts.
const prepare = (payload) => prepareApproval(payload.id);
const save = (payload, txHash) => approveApplication(payload.id, txHash);

// The reviewer is always an admin, who has no profile: "You", or "Admin"
// with the short wallet for another admin.
function ReviewerName({ address }) {
  const { session } = useAuth();
  if (address.toLowerCase() === session?.address?.toLowerCase())
    return t("admin.admins.you");
  return `${t("admin.role")} ${shortAddress(address)}`;
}

function Applicant({ application: a }) {
  const p = a.profile;
  const saved = p.details || {};
  const point = pointOf(p.latitude, p.longitude);
  const fields = Object.fromEntries(
    (PROFILE_DETAILS[a.role] || []).map((f) => [f.name, f]),
  );
  // Category codes as their label; the "other" text shows in its category.
  const details = Object.entries(saved)
    .filter(([key]) => !(fields[key] && fields[key].otherOf))
    .map(([key, value]) => {
      const f = fields[key] || {};
      return {
        label: f.label || key,
        value: f.category
          ? categoryText(f.category, value, saved[f.other])
          : String(value),
      };
    });
  return (
    <Card title={t("applications.review.applicant")}>
      <KvList
        labelWidth={180}
        rows={[
          { label: t("applications.review.role"), value: roleLabel(a.role) },
          {
            label: t("applications.review.status"),
            value: <ApplicationStatus status={a.status} />,
          },
          {
            label: t("applications.review.sent"),
            value: formatDay(a.createdAt),
          },
          {
            label: t("applications.review.wallet"),
            value: a.address,
            mono: true,
          },
          {
            label: t("applications.review.name"),
            value: p.name || t("applications.review.none"),
          },
          {
            label: t("applications.review.location"),
            value: placeOnly(p.location) || t("applications.review.none"),
          },
          point && {
            label: t("applications.review.point"),
            value: <bdi>{showPoint(point)}</bdi>,
          },
          {
            label: t("applications.review.contactPhone"),
            value: p.contactPhone || t("applications.review.none"),
          },
          {
            label: t("applications.review.email"),
            value: p.email || t("applications.review.none"),
          },
          {
            label: t("applications.review.postal"),
            value: p.address || t("applications.review.none"),
          },
          ...details,
          {
            label: t("applications.review.licence"),
            value: a.licenseCertificate ? (
              <FileLink file={a.licenseCertificate} />
            ) : (
              t("applications.review.none")
            ),
          },
          {
            label: t("applications.review.certificates"),
            value: (
              <FileLinks
                files={a.certificateFiles}
                none={t("applications.review.none")}
              />
            ),
          },
          a.reviewedBy && {
            label: t("applications.review.reviewedBy"),
            value: <ReviewerName address={a.reviewedBy} />,
          },
          a.rejectionReason && {
            label: t("applications.review.reason"),
            value: a.rejectionReason,
          },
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
    if (!reason.trim()) return setError(t("applications.review.needReason"));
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
    <Card title={t("applications.review.decision")}>
      {!pending && (
        <>
          <TextInput
            id="reject-reason"
            type="textarea"
            label={t("applications.review.rejectReason")}
            hint={t("applications.review.rejectHint")}
            error={error}
            value={reason}
            onChange={setReason}
            disabled={locked}
            inputProps={{ maxLength: 1000 }}
          />
          <FormFooter note={t("admin.form.note")}>
            <Button variant="dangerOutline" onClick={reject} disabled={locked}>
              {sending
                ? t("applications.review.rejecting")
                : t("applications.review.reject")}
            </Button>
            <Button onClick={approve} disabled={locked}>
              {flow.busy
                ? t("applications.review.working")
                : t("applications.review.approve")}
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
  const back = {
    to: "/admin/applications",
    label: t("applications.review.back"),
  };
  const header = {
    eyebrow: t("admin.role"),
    title: t("applications.review.title"),
    back,
  };
  const backButton = <Button to={back.to}>{back.label}</Button>;
  const application =
    load.data && load.data.find((a) => String(a.id) === String(id));

  if (flow.step === "done") {
    // The application is the one on this page, whichever way it was saved.
    const done = (flow.result && flow.result.application) || application;
    return (
      <SuccessScreen
        title={t("applications.review.approvedTitle")}
        text={
          done &&
          t("applications.review.approvedDone", {
            name: done.profile.name,
            role: roleLabel(done.role),
          })
        }
        actions={backButton}
      />
    );
  }
  if (rejected && application) {
    return (
      <SuccessScreen
        title={t("applications.review.rejectedTitle")}
        text={t("applications.review.rejectedDone", {
          name: application.profile.name,
        })}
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

  if (load.loading && !application)
    return <Loading text={t("applications.review.loading")} />;
  if (load.error && !application) {
    return <ErrorMessage error={load.error} onRetry={load.reload} />;
  }
  if (!application)
    return <MessagePage {...header} text={t("applications.review.notFound")} />;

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
