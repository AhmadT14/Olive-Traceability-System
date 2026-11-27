import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  getBatchChain,
  getMyTransporterJobs,
  getTransporterJobs,
  prepareClaim,
  saveClaim,
} from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import { useAsync } from "../../../hooks/useAsync";
import { useTxFlow } from "../../../wallet/useTxFlow";
import { RECORD_FIELDS } from "../../../forms/fields";
import { buildRecord, validateRecord } from "../../../forms/record";
import RecordFields from "../../../forms/RecordFields";
import Card from "../../../components/Card";
import Button from "../../../components/Button";
import ParticipantName from "../../../components/ParticipantName";
import TxProgress from "../../../components/TxProgress";
import { Loading, ErrorMessage } from "../../../components/State";
import JobSummary from "../JobSummary";
import PendingNotice from "../../../components/PendingNotice";
import { CLAIM_KEY, pickupForm, PENDING_KINDS } from "../jobs";
import { TEXT } from "../strings";
import "../../../forms/form-page.css";

const T = TEXT.claim;
const enc = encodeURIComponent;
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

// The caller's reserved job for this batch. If the reservation is on chain
// but its save never arrived, the job is still open on the board, and the
// backend lets the claim take it anyway.
async function loadJob(batchId, address) {
  const [mine, chain] = await Promise.all([
    getMyTransporterJobs(),
    getBatchChain(batchId),
  ]);
  const reserved = mine.jobs.find(
    (j) => j.batchId === batchId && j.status === "reserved",
  );
  const mineOnChain =
    chain.status === "Reserved" && same(chain.reservedBy, address);
  if (reserved && mineOnChain) return { job: reserved, chain };
  // The chain reports an expired reservation as Listed, while the job list
  // may still say reserved until the backend sweep frees it.
  if (reserved) return { job: null, chain, expired: true };
  if (mineOnChain) {
    const board = await getTransporterJobs();
    return { job: board.jobs.find((j) => j.batchId === batchId), chain };
  }
  return { job: null, chain };
}

// Save takes the same record as prepare; the batch ID moves to the URL.
function saveTransporterClaim(payload, txHash) {
  const { batchId, ...record } = payload;
  return saveClaim(batchId, { txHash, ...record });
}

function keptValues(payload) {
  const record = { ...payload };
  delete record.batchId;
  return record;
}

function Claimed({ batchId, destination }) {
  const D = TEXT.claimed;
  return (
    <Card page title={D.title}>
      <p>{D.intro(batchId)}</p>
      <dl className="form-page__facts">
        <dt>{D.deliverTo}</dt>
        <dd>
          <ParticipantName address={destination} />
        </dd>
      </dl>
      <div className="form-page__links">
        <Link
          to={`/transporter/active/${enc(batchId)}/deliver`}
          className="button button--primary"
        >
          {D.deliverNow}
        </Link>
        <Link to="/transporter/active">{D.myJobs}</Link>
        <Link to="/transporter/jobs">{D.board}</Link>
      </div>
    </Card>
  );
}

export default function ClaimJob() {
  const { batchId } = useParams();
  const { session } = useAuth();
  const load = useAsync(
    () => loadJob(batchId, session.address),
    `claim-job:${batchId}`,
  );
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const flow = useTxFlow({
    key: CLAIM_KEY,
    prepare: prepareClaim,
    save: saveTransporterClaim,
  });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const job = load.data && load.data.job;
  const chain = load.data && load.data.chain;

  if (flow.step === "done" && chain) {
    return <Claimed batchId={batchId} destination={chain.destination} />;
  }

  // Another claim still needs its details saved; that comes first.
  if (pending && !pendingHere) {
    return (
      <Card page title={T.title(batchId)}>
        <PendingNotice kinds={PENDING_KINDS} only={CLAIM_KEY} blocked />
      </Card>
    );
  }

  if (load.loading && !load.data) return <Loading text={T.loading} />;
  if (load.error) {
    return <ErrorMessage error={load.error} onRetry={load.reload} />;
  }

  if (!job && !pendingHere && !flow.busy) {
    return (
      <Card page title={T.title(batchId)}>
        <p>{load.data.expired ? T.expired : T.gone}</p>
        <div className="form-page__links">
          <Link to="/transporter/jobs">{T.backToBoard}</Link>
          <Link to="/transporter/active">{T.toMyJobs}</Link>
        </div>
      </Card>
    );
  }

  // The stage does not change on a claim, so it is right even after mining.
  const fields = RECORD_FIELDS[pickupForm(chain.stage)];
  const formValues = pendingHere ? keptValues(pending.payload) : values;
  const fieldErrors = {
    ...errors,
    ...((flow.error && flow.error.fieldErrors) || {}),
  };
  const locked = flow.busy || Boolean(pending);

  async function submit(event) {
    event.preventDefault();
    const next = validateRecord(fields, formValues);
    setErrors(next);
    if (Object.keys(next).length) return;
    // One payload object for both prepare and save.
    const result = await flow.run({
      batchId,
      ...buildRecord(fields, formValues),
    });
    // A failed claim may mean the reservation was released: check again.
    if (!result) load.reload();
  }

  return (
    <Card page title={T.title(batchId)}>
      {job && <JobSummary job={job} />}
      <p className="form-page__intro">{T.intro}</p>
      <form onSubmit={submit} noValidate>
        <RecordFields
          fields={fields}
          values={formValues}
          errors={fieldErrors}
          onChange={(name, value) =>
            setValues((v) => ({ ...v, [name]: value }))
          }
          disabled={locked}
        />
        {!pending && (
          <Button type="submit" disabled={locked}>
            {locked ? T.working : T.submit}
          </Button>
        )}
      </form>
      <TxProgress flow={flow} />
    </Card>
  );
}
