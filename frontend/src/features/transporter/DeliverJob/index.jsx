import { useParams } from "react-router-dom";
import {
  getBatchChain,
  getMyTransporterJobs,
  prepareHandover,
  saveHandover,
} from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import { RECORD_FIELDS } from "../../../forms/fields";
import RecordForm from "../../../forms/RecordForm";
import Button from "../../../components/Button";
import Dim from "../../../components/Dim";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import ParticipantName from "../../../components/ParticipantName";
import PendingNotice from "../../../components/PendingNotice";
import SuccessScreen from "../../../components/SuccessScreen";
import { Loading, ErrorMessage } from "../../../components/State";
import { Labeled } from "../../../components/form";
import JobSummary from "../JobSummary";
import { DELIVER_KEY, deliveryForm, partyName, PENDING_KINDS } from "../jobs";
import { TEXT } from "../strings";

const T = TEXT.deliver;
const BACK = { to: "/transporter/active", label: TEXT.myJobs.backToMyJobs };

// The batch ID moves to the URL and the target is only needed for prepare.
function keptRecord(payload) {
  const record = { ...payload };
  delete record.batchId;
  delete record.targetAddress;
  return record;
}

// Save takes the same record as prepare.
const saveTransporterHandover = (payload, txHash) =>
  saveHandover(payload.batchId, { txHash, ...keptRecord(payload) });

function Delivered({ batchId, target }) {
  const D = TEXT.delivered;
  return (
    <SuccessScreen
      title={D.title}
      text={D.intro(batchId)}
      rows={[
        { label: D.receiver, value: <ParticipantName address={target} /> },
      ]}
      actions={
        <>
          <Button to={`/batches/${encodeURIComponent(batchId)}`}>
            {D.openBatch}
          </Button>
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

export default function DeliverJob() {
  const { batchId } = useParams();
  const mine = useLoad(["jobs", "mine"], getMyTransporterJobs);
  const chain = useLoad(["batch", batchId, "chain"], () =>
    getBatchChain(batchId),
  );
  const flow = useTxFlow({
    key: DELIVER_KEY,
    prepare: prepareHandover,
    save: saveTransporterHandover,
  });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const job = mine.data && mine.data.jobs.find((j) => j.batchId === batchId);
  const header = { eyebrow: TEXT.role, title: T.title(batchId), back: BACK };

  if (flow.step === "done" && flow.result) {
    return <Delivered batchId={batchId} target={flow.result.targetAddress} />;
  }

  // Another delivery still needs its details saved; that comes first.
  if (pending && !pendingHere) {
    return (
      <Page {...header}>
        <PendingNotice kinds={PENDING_KINDS} only={DELIVER_KEY} blocked />
      </Page>
    );
  }

  const open = pendingHere || flow.busy;
  // A job list from before the pickup may still be shown while it reloads.
  const ready = job && job.status === "claimed";
  if (
    (chain.loading && !chain.data) ||
    (mine.loading && (!mine.data || (!ready && !open)))
  ) {
    return <Loading text={T.loading} />;
  }
  if (!mine.data || !chain.data) {
    return (
      <ErrorMessage
        error={mine.error || chain.error}
        onRetry={() => {
          mine.reload();
          chain.reload();
        }}
      />
    );
  }

  if (!open && !job) return <MessagePage {...header} text={T.notMine} />;
  if (!open && job.status === "handover_pending") {
    return (
      <MessagePage
        {...header}
        text={T.alreadyHanded(partyName(job.destination))}
      />
    );
  }

  // The target is the job destination, never a free choice.
  const target = pendingHere
    ? pending.payload.targetAddress
    : job && job.destination.address;

  return (
    <Page {...header} intro={T.intro}>
      {job && <JobSummary job={job} />}
      <RecordForm
        title={T.record}
        fields={RECORD_FIELDS[deliveryForm(chain.data.stage)]}
        flow={flow}
        kept={pendingHere ? keptRecord(pending.payload) : undefined}
        // One payload object for both prepare and save.
        onRecord={(record) =>
          flow.run({ batchId, targetAddress: target, ...record })
        }
        submit={T.submit}
        working={T.working}
        top={() => (
          <Labeled id="target" label={T.destination}>
            <div>
              <ParticipantName address={target} />
              <Dim>{T.destinationHint}</Dim>
            </div>
          </Labeled>
        )}
      />
    </Page>
  );
}
