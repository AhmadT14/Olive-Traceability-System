import { useParams } from "react-router-dom";
import {
  getBatchChain,
  prepareBatchRelease,
  prepareRelease,
  saveBatchRelease,
  saveRelease,
} from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import KvList from "../../../components/KvList";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import ParticipantName from "../../../components/ParticipantName";
import PendingNotice from "../../../components/PendingNotice";
import SuccessScreen from "../../../components/SuccessScreen";
import TxProgress from "../../../components/TxProgress";
import { FormFooter } from "../../../components/form";
import { Loading, ErrorMessage } from "../../../components/State";
import { formatDeadline } from "../../../utils/format";
import { TEXT as T } from "../strings";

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
  eyebrow,
}) {
  const { batchId } = useParams();
  const load = useLoad(["release", flowKey, batchId], async () => {
    const [chain, jobId] = await Promise.all([
      getBatchChain(batchId),
      findJobId ? findJobId(batchId) : null,
    ]);
    return { chain, jobId };
  });
  const flow = useTxFlow({ key: flowKey, ...ROUTES[mode] });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const header = { eyebrow, title: T.title(batchId), back };

  if (flow.step === "done") {
    return (
      <SuccessScreen
        title={T.done.title}
        text={T.done.intro(batchId)}
        actions={<Button to={back.to}>{back.label}</Button>}
      />
    );
  }

  // Another release still needs saving; that comes first.
  if (pending && !pendingHere) {
    return (
      <Page {...header}>
        <PendingNotice kinds={[pendingKind]} blocked />
      </Page>
    );
  }

  const idle = !pendingHere && !flow.busy;
  const { chain, jobId } = load.data || {};
  let blocker = null;
  if (chain && idle && chain.status !== "Reserved") blocker = T.notReserved;
  else if (chain && idle && findJobId && !jobId) blocker = T.noJob;

  if (load.loading && (!chain || blocker)) return <Loading text={T.loading} />;
  if (!chain) {
    return <ErrorMessage error={load.error} onRetry={load.reload} />;
  }
  if (blocker) return <MessagePage {...header} text={blocker} />;

  async function release() {
    const result = await flow.run({ jobId, batchId });
    if (!result) load.reload();
  }

  const locked = flow.busy || Boolean(pending);
  return (
    <Page {...header} intro={T.intro[mode]}>
      <Card>
        {mode === "lister" && (
          <KvList
            rows={[
              {
                label: T.reservedBy,
                value: <ParticipantName address={chain.reservedBy} />,
              },
              chain.reservedUntil && {
                label: T.reservedUntil,
                value: formatDeadline(chain.reservedUntil),
              },
            ]}
          />
        )}
        {!pending && (
          <FormFooter note={T.note}>
            <Button variant="danger" onClick={release} disabled={locked}>
              {locked ? T.working : T.submit}
            </Button>
          </FormFooter>
        )}
        <TxProgress flow={flow} />
      </Card>
    </Page>
  );
}
