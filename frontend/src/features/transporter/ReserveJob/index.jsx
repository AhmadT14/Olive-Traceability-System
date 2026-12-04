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
import { TEXT } from "../strings";

const T = TEXT.reserve;
const BACK = { to: "/transporter/jobs", label: T.backToBoard };

// The payload keeps batchId so PendingNotice can point back to this page.
const prepare = (payload) => prepareReserve(payload.jobId);
const save = (payload, txHash) => saveReserve(payload.jobId, txHash);

function Reserved({ batchId, source, until }) {
  const D = TEXT.reserved;
  return (
    <SuccessScreen
      title={D.title}
      text={D.intro(batchId)}
      rows={[
        source && { label: D.pickUpFrom, value: partyName(source) },
        until && { label: D.pickUpBefore, value: formatDeadline(until) },
      ]}
      actions={
        <>
          <Button to={claimPath(batchId)}>{D.pickUpNow}</Button>
          <Button variant="secondary" to="/transporter/active">
            {D.myJobs}
          </Button>
          <Button variant="secondary" to="/transporter/jobs">
            {D.board}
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
  const header = { eyebrow: TEXT.role, title: T.title(batchId), back: BACK };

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
  if (jobs.loading && !job && !open) return <Loading text={T.loading} />;
  if (jobs.error && !open) {
    return <ErrorMessage error={jobs.error} onRetry={jobs.reload} />;
  }
  if (!job && !open) return <MessagePage {...header} text={T.gone} />;

  async function reserve() {
    const result = await flow.run({ jobId: job.id, batchId });
    // A failed reservation may mean another transporter took it.
    if (!result) jobs.reload();
  }

  const locked = flow.busy || Boolean(pending);
  return (
    <Page {...header} intro={T.intro}>
      {job && <JobSummary job={job} />}
      <Card>
        {!pending && (
          <FormFooter note={T.note}>
            <Button onClick={reserve} disabled={locked || !job}>
              {locked ? T.working : T.submit}
            </Button>
          </FormFooter>
        )}
        <TxProgress flow={flow} />
      </Card>
    </Page>
  );
}
