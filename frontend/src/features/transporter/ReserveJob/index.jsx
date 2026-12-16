import { t } from "../../../i18n";
import { useParams } from "react-router-dom";
import { getTransporterJobs, prepareReserve, saveReserve } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import PendingNotice from "../../../components/PendingNotice";
import SuccessScreen from "../../../components/SuccessScreen";
import TxProgress from "../../../components/TxProgress";
import { FormFooter } from "../../../components/form";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDeadline } from "../../../utils/format";
import JobSummary from "../JobSummary";
import { claimPath, partyName, PENDING_KINDS, RESERVE_KEY } from "../jobs";
const BACK = {
  to: "/transporter/jobs",
  get label() {
    return t("transporter.reserve.backToBoard");
  },
};

// The payload keeps batchId so PendingNotice can point back to this page.
const prepare = (payload) => prepareReserve(payload.jobId);
const save = (payload, txHash) => saveReserve(payload.jobId, txHash);

function Reserved({ batchId, source, until }) {
  return (
    <SuccessScreen
      title={t("transporter.reserved.title")}
      text={t("transporter.reserved.intro", { batchId })}
      rows={[
        source && {
          label: t("transporter.reserved.pickUpFrom"),
          value: partyName(source),
        },
        until && {
          label: t("transporter.reserved.pickUpBefore"),
          value: formatDeadline(until),
        },
      ]}
      actions={
        <>
          <Button to={claimPath(batchId)}>
            {t("transporter.reserved.pickUpNow")}
          </Button>
          <Button variant="secondary" to="/transporter/active">
            {t("transporter.reserved.myJobs")}
          </Button>
          <Button variant="secondary" to="/transporter/jobs">
            {t("transporter.reserved.board")}
          </Button>
        </>
      }
    />
  );
}

export default function ReserveJob() {
  const { batchId } = useParams();
  const jobs = useLoad(["jobs", "open"], getTransporterJobs);
  const flow = useTxFlow({ key: RESERVE_KEY, prepare, save });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const job = jobs.data && jobs.data.jobs.find((j) => j.batchId === batchId);
  const header = {
    eyebrow: t("transporter.role"),
    title: t("transporter.reserve.title", { batchId }),
    back: BACK,
  };

  if (flow.step === "done" && flow.result) {
    return (
      <Reserved
        batchId={batchId}
        source={flow.result.source}
        until={flow.result.reservedUntil}
      />
    );
  }

  // Another reservation still needs saving; that comes first.
  if (pending && !pendingHere) {
    return (
      <Page {...header}>
        <PendingNotice kinds={PENDING_KINDS} only={RESERVE_KEY} blocked />
      </Page>
    );
  }

  const open = pendingHere || flow.busy;
  if (jobs.loading && !job && !open)
    return <Loading text={t("transporter.reserve.loading")} />;
  if (jobs.error && !open) {
    return <ErrorMessage error={jobs.error} onRetry={jobs.reload} />;
  }
  if (!job && !open)
    return <MessagePage {...header} text={t("transporter.reserve.gone")} />;
  // The contract refuses a transporter whose reservation of this batch
  // ended without a pickup at this stage (API.md "Job reservation").
  if (job && job.reservationBlocked && !open)
    return <MessagePage {...header} text={t("transporter.board.blocked")} />;

  async function reserve() {
    const result = await flow.run({ jobId: job.id, batchId });
    // A failed reservation may mean another transporter took it.
    if (!result) jobs.reload();
  }

  const locked = flow.busy || Boolean(pending);
  return (
    <Page {...header} intro={t("transporter.reserve.intro")}>
      {job && <JobSummary job={job} />}
      <Card>
        {!pending && (
          <FormFooter note={t("transporter.reserve.note")}>
            <Button onClick={reserve} disabled={locked || !job}>
              {locked
                ? t("transporter.reserve.working")
                : t("transporter.reserve.submit")}
            </Button>
          </FormFooter>
        )}
        <TxProgress flow={flow} />
      </Card>
    </Page>
  );
}
