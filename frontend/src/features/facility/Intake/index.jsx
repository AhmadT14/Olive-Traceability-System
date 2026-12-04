import { useParams } from "react-router-dom";
import { getBatchChain, getBatchHistory, prepareReceipt } from "../../../api";
import { ROLE_LABELS } from "../../../auth/roles";
import { useAuth } from "../../../auth/useAuth";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import { RECORD_FIELDS } from "../../../forms/fields";
import RecordForm from "../../../forms/RecordForm";
import AddressChip from "../../../components/AddressChip";
import Button from "../../../components/Button";
import CardGrid from "../../../components/CardGrid";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import ParticipantName from "../../../components/ParticipantName";
import PendingNotice from "../../../components/PendingNotice";
import SuccessScreen from "../../../components/SuccessScreen";
import { Loading, ErrorMessage } from "../../../components/State";
import RecordSummary from "../RecordSummary";
import QrPreview from "../QrPreview";
import { FACILITIES } from "../config";
import { isInFacility } from "../roleBatches";
import {
  batchPath,
  inboxPath,
  intakeKey,
  keptValues,
  listPath,
  pendingKinds,
  same,
  tracePath,
  traceUrl,
} from "../flow";
import { TEXT } from "../strings";

const T = TEXT.intake;

function Received({ role, batchId }) {
  const D = TEXT.received;
  const R = TEXT.roles[role];
  return (
    <SuccessScreen
      title={D.title}
      text={D.intro(batchId, R.next)}
      actions={
        <>
          <Button to={listPath(role, batchId)}>{R.list}</Button>
          <Button variant="secondary" to={batchPath(batchId)}>
            {D.openBatch}
          </Button>
          <Button variant="secondary" to={inboxPath(role)}>
            {D.toInbox}
          </Button>
        </>
      }
    />
  );
}

// The retailer is the last step: show the public page and its QR.
function JourneyEnd({ role, batchId }) {
  const D = TEXT.journeyEnd;
  const url = traceUrl(batchId);
  return (
    <SuccessScreen
      title={D.title}
      text={D.intro(batchId)}
      rows={[
        { label: D.link, value: <AddressChip address={url} name={url} /> },
      ]}
      actions={
        <>
          <Button to={tracePath(batchId)}>{D.openPublic}</Button>
          <Button variant="secondary" to={batchPath(batchId)}>
            {TEXT.received.openBatch}
          </Button>
          <Button variant="secondary" to={`/${role}/inventory`}>
            {D.toInventory}
          </Button>
        </>
      }
    >
      <QrPreview role={role} batchId={batchId} hint={D.qrHint} />
    </SuccessScreen>
  );
}

// Confirm receipt of a batch a transporter handed over to this facility.
export default function Intake({ role }) {
  const config = FACILITIES[role];
  const R = TEXT.roles[role];
  const key = intakeKey(role);
  const { batchId } = useParams();
  const { session } = useAuth();
  const chain = useLoad(["batch", batchId, "chain"], () =>
    getBatchChain(batchId),
  );
  const history = useLoad(["batch", batchId, "history"], () =>
    getBatchHistory(batchId),
  );
  const flow = useTxFlow({
    key,
    prepare: prepareReceipt,
    // Save takes the same record as prepare; the batch ID moves to the URL.
    save: (payload, txHash) =>
      config.saveReceipt(payload.batchId, { txHash, ...keptValues(payload) }),
  });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const header = {
    eyebrow: ROLE_LABELS[role],
    title: T.title(batchId),
    back: { to: inboxPath(role), label: T.toInbox },
  };

  if (flow.step === "done") {
    return config.listing ? (
      <Received role={role} batchId={batchId} />
    ) : (
      <JourneyEnd role={role} batchId={batchId} />
    );
  }

  // Another receipt still needs its details saved; that comes first.
  if (pending && !pendingHere) {
    return (
      <Page {...header}>
        <PendingNotice kinds={pendingKinds(role)} only={key} blocked />
      </Page>
    );
  }

  const batch = chain.data;
  const waitingForMe =
    batch &&
    batch.status === "PendingHandover" &&
    batch.stage === config.from &&
    same(batch.pendingTarget, session.address);
  const open = waitingForMe || pendingHere || flow.busy;

  if (chain.loading && (!batch || !open))
    return <Loading text={TEXT.loading} />;
  if (!batch) {
    return <ErrorMessage error={chain.error} onRetry={chain.reload} />;
  }
  if (!open) {
    const mine = same(batch.custodian, session.address);
    const canList = mine && config.listing && isInFacility(role, batch);
    const here =
      mine &&
      (isInFacility(role, batch) ||
        (batch.stage === config.stage &&
          ["Listed", "Reserved"].includes(batch.status)));
    return (
      <MessagePage
        {...header}
        text={here ? T.alreadyHere : T.notForYou}
        actions={
          canList && <Button to={listPath(role, batchId)}>{R.list}</Button>
        }
      />
    );
  }

  // The sender's own record (its listing, or the farm record) and the
  // transporter's delivery record, both from the latest handover.
  const events = (history.data && history.data.events) || [];
  const last = (...names) => events.filter((e) => names.includes(e.name)).pop();

  return (
    <Page {...header} intro={T.intro(R.product, R.unit)}>
      {history.loading && !history.data && <Loading text={TEXT.loading} />}
      <ErrorMessage error={history.error} onRetry={history.reload} />
      {history.data && (
        <CardGrid>
          <RecordSummary
            title={TEXT.records.sender[config.from]}
            event={last("BatchCreated", "BatchListed")}
          />
          <RecordSummary
            title={TEXT.records.delivery}
            event={last("HandoverInitiated")}
            first={{
              label: T.broughtBy,
              value: <ParticipantName address={batch.custodian} />,
            }}
          />
        </CardGrid>
      )}
      <RecordForm
        title={T.record}
        fields={RECORD_FIELDS[config.receipt]}
        flow={flow}
        kept={pendingHere ? keptValues(pending.payload) : undefined}
        // One payload object for both prepare and save.
        onRecord={(record) => flow.run({ batchId, ...record })}
        attachments={config.attachments}
        submit={T.submit}
        working={T.working}
      />
    </Page>
  );
}
