import { Link, useParams } from "react-router-dom";
import {
  getBatchChain,
  prepareBatchRelease,
  prepareRelease,
  saveBatchRelease,
  saveRelease,
} from "../../../api";
import { useAsync } from "../../../hooks/useAsync";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Card from "../../../components/Card";
import Button from "../../../components/Button";
import ParticipantName from "../../../components/ParticipantName";
import TxProgress from "../../../components/TxProgress";
import PendingNotice from "../../../components/PendingNotice";
import { Loading, ErrorMessage } from "../../../components/State";
import { TEXT as T } from "../strings";
import { formatDeadline } from "../../../utils/format";
import "../../../forms/form-page.css";

// The transporter releases by job id, the lister by batch id (it cannot see
// the job). The payload keeps batchId so PendingNotice can point back here.
const ROUTES = {
  transporter: {
    prepare: (payload) => prepareRelease(payload.jobId),
    save: (payload, txHash) => saveRelease(payload.jobId, txHash),
  },
  lister: {
    prepare: (payload) => prepareBatchRelease(payload.batchId),
    save: (payload, txHash) => saveBatchRelease(payload.batchId, txHash),
  },
};

// Release page for the transporter who reserved a batch (`mode`
// "transporter") or the farmer or facility that listed it ("lister").
// `findJobId(batchId)` (transporter only) gives the reserved job's id or
// null; `flowKey` and `pendingKind` are this role's useTxFlow key and
// PendingNotice entry.
export default function ReleaseReservation({
  mode,
  flowKey,
  pendingKind,
  findJobId,
  back,
}) {
  const { batchId } = useParams();
  const load = useAsync(async () => {
    const [chain, jobId] = await Promise.all([
      getBatchChain(batchId),
      findJobId ? findJobId(batchId) : null,
    ]);
    return { chain, jobId };
  }, `release:${flowKey}:${batchId}`);
  const flow = useTxFlow({ key: flowKey, ...ROUTES[mode] });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const backLink = <Link to={back.to}>{back.text}</Link>;

  if (flow.step === "done") {
    return (
      <Card page title={T.done.title}>
        <p>{T.done.intro(batchId)}</p>
        <div className="form-page__links">{backLink}</div>
      </Card>
    );
  }

  // Another release still needs saving; that comes first.
  if (pending && !pendingHere) {
    return (
      <Card page title={T.title(batchId)}>
        <PendingNotice kinds={[pendingKind]} blocked />
      </Card>
    );
  }

  if (load.loading && !load.data) return <Loading text={T.loading} />;
  if (load.error) {
    return <ErrorMessage error={load.error} onRetry={load.reload} />;
  }

  const { chain, jobId } = load.data;
  const idle = !pendingHere && !flow.busy;
  let blocker = null;
  if (idle && chain.status !== "Reserved") blocker = T.notReserved;
  else if (idle && findJobId && !jobId) blocker = T.noJob;

  if (blocker) {
    return (
      <Card page title={T.title(batchId)}>
        <p>{blocker}</p>
        <div className="form-page__links">{backLink}</div>
      </Card>
    );
  }

  async function release() {
    const result = await flow.run({ jobId, batchId });
    if (!result) load.reload();
  }

  const locked = flow.busy || Boolean(pending);
  return (
    <Card page title={T.title(batchId)}>
      {mode === "lister" && (
        <dl className="form-page__facts">
          <dt>{T.reservedBy}</dt>
          <dd>
            <ParticipantName address={chain.reservedBy} />
          </dd>
          {chain.reservedUntil && (
            <>
              <dt>{T.reservedUntil}</dt>
              <dd>{formatDeadline(chain.reservedUntil)}</dd>
            </>
          )}
        </dl>
      )}
      <p className="form-page__intro">{T.intro[mode]}</p>
      {!pending && (
        <Button onClick={release} disabled={locked}>
          {locked ? T.working : T.submit}
        </Button>
      )}
      <TxProgress flow={flow} />
      <div className="form-page__links">{backLink}</div>
    </Card>
  );
}
