import { Link, useParams } from "react-router-dom";
import { getTransporterJobs, prepareReserve, saveReserve } from "../../../api";
import { useAsync } from "../../../hooks/useAsync";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Card from "../../../components/Card";
import Button from "../../../components/Button";
import TxProgress from "../../../components/TxProgress";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDeadline } from "../../../utils/format";
import JobSummary from "../JobSummary";
import PendingNotice from "../../../components/PendingNotice";
import { claimPath, partyName, PENDING_KINDS, RESERVE_KEY } from "../jobs";
import { TEXT } from "../strings";
import "../../../components/Button/style.css";
import "../../../forms/form-page.css";

const T = TEXT.reserve;

// The payload keeps batchId so PendingNotice can point back to this page.
const prepare = (payload) => prepareReserve(payload.jobId);
const save = (payload, txHash) => saveReserve(payload.jobId, txHash);

function Reserved({ batchId, source, until }) {
  const D = TEXT.reserved;
  return (
    <Card page title={D.title}>
      <p>{D.intro(batchId)}</p>
      <dl className="form-page__facts">
        <dt>{D.pickUpFrom}</dt>
        <dd>{partyName(source)}</dd>
        {until && (
          <>
            <dt>{D.pickUpBefore}</dt>
            <dd>{formatDeadline(until)}</dd>
          </>
        )}
      </dl>
      <div className="form-page__links">
        <Link to={claimPath(batchId)} className="button button--primary">
          {D.pickUpNow}
        </Link>
        <Link to="/transporter/active">{D.myJobs}</Link>
        <Link to="/transporter/jobs">{D.board}</Link>
      </div>
    </Card>
  );
}

export default function ReserveJob() {
  const { batchId } = useParams();
  const jobs = useAsync(getTransporterJobs, "transporter-jobs");
  const flow = useTxFlow({ key: RESERVE_KEY, prepare, save });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const job = jobs.data && jobs.data.jobs.find((j) => j.batchId === batchId);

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
      <Card page title={T.title(batchId)}>
        <PendingNotice kinds={PENDING_KINDS} only={RESERVE_KEY} blocked />
      </Card>
    );
  }

  if (jobs.loading && !jobs.data) return <Loading text={T.loading} />;
  if (jobs.error) {
    return <ErrorMessage error={jobs.error} onRetry={jobs.reload} />;
  }

  if (!job && !pendingHere && !flow.busy) {
    return (
      <Card page title={T.title(batchId)}>
        <p>{T.gone}</p>
        <div className="form-page__links">
          <Link to="/transporter/jobs">{T.backToBoard}</Link>
        </div>
      </Card>
    );
  }

  async function reserve() {
    const result = await flow.run({ jobId: job.id, batchId });
    // A failed reservation may mean another transporter took it.
    if (!result) jobs.reload();
  }

  const locked = flow.busy || Boolean(pending);
  return (
    <Card page title={T.title(batchId)}>
      {job && <JobSummary job={job} />}
      <p className="form-page__intro">{T.intro}</p>
      {!pending && (
        <Button onClick={reserve} disabled={locked || !job}>
          {locked ? T.working : T.submit}
        </Button>
      )}
      <TxProgress flow={flow} />
    </Card>
  );
}
