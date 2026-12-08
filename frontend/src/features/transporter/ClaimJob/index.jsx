import { t } from "../../../i18n";
import { useParams } from "react-router-dom";
import {
  getBatchChain,
  getMyTransporterJobs,
  getTransporterJobs,
  prepareClaim,
  saveClaim,
} from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import { RECORD_FIELDS } from "../../../forms/fields";
import RecordForm from "../../../forms/RecordForm";
import Button from "../../../components/Button";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import ParticipantName from "../../../components/ParticipantName";
import PendingNotice from "../../../components/PendingNotice";
import SuccessScreen from "../../../components/SuccessScreen";
import { Loading, ErrorMessage } from "../../../components/State";
import JobSummary from "../JobSummary";
import { CLAIM_KEY, deliverPath, pickupForm, PENDING_KINDS } from "../jobs";
const BACK = {
  to: "/transporter/active",
  get label() {
    return t("transporter.myJobs.backToMyJobs");
  },
};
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
    const job = board.jobs.find((j) => j.batchId === batchId);
    return { job: job || null, chain };
  }
  return { job: null, chain };
}

// Save takes the same record as prepare; the batch ID moves to the URL.
function saveTransporterClaim(payload, txHash) {
  const { batchId, ...record } = payload;
  return saveClaim(batchId, { txHash, ...record });
}

function keptRecord(payload) {
  const record = { ...payload };
  delete record.batchId;
  return record;
}

function Claimed({ batchId, destination }) {
  return (
    <SuccessScreen
      title={t("transporter.claimed.title")}
      text={t("transporter.claimed.intro", { batchId })}
      rows={[
        {
          label: t("transporter.claimed.deliverTo"),
          value: <ParticipantName address={destination} />,
        },
      ]}
      actions={
        <>
          <Button to={deliverPath(batchId)}>
            {t("transporter.claimed.deliverNow")}
          </Button>
          <Button variant="secondary" to="/transporter/active">
            {t("transporter.claimed.myJobs")}
          </Button>
          <Button variant="secondary" to="/transporter/jobs">
            {t("transporter.claimed.board")}
          </Button>
        </>
      }
    />
  );
}

export default function ClaimJob() {
  const { batchId } = useParams();
  const { session } = useAuth();
  const load = useLoad(["jobs", "claim", batchId], () =>
    loadJob(batchId, session.address),
  );
  const flow = useTxFlow({
    key: CLAIM_KEY,
    prepare: prepareClaim,
    save: saveTransporterClaim,
  });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const job = load.data && load.data.job;
  const chain = load.data && load.data.chain;
  const header = {
    eyebrow: t("transporter.role"),
    title: t("transporter.claim.title", { batchId }),
    back: BACK,
  };

  if (flow.step === "done" && chain) {
    return <Claimed batchId={batchId} destination={chain.destination} />;
  }

  // Another claim still needs its details saved; that comes first.
  if (pending && !pendingHere) {
    return (
      <Page {...header}>
        <PendingNotice kinds={PENDING_KINDS} only={CLAIM_KEY} blocked />
      </Page>
    );
  }

  if (load.loading && (!load.data || (!job && !pendingHere && !flow.busy))) {
    return <Loading text={t("transporter.claim.loading")} />;
  }
  if (!load.data) {
    return <ErrorMessage error={load.error} onRetry={load.reload} />;
  }

  if (!job && !pendingHere && !flow.busy) {
    return (
      <MessagePage
        {...header}
        text={
          load.data.expired
            ? t("transporter.claim.expired")
            : t("transporter.claim.gone")
        }
        actions={
          <Button variant="secondary" to="/transporter/jobs">
            {t("transporter.claim.backToBoard")}
          </Button>
        }
      />
    );
  }

  async function claim(record) {
    // One payload object for both prepare and save.
    const result = await flow.run({ batchId, ...record });
    // A failed claim may mean the reservation was released: check again.
    if (!result) load.reload();
  }

  return (
    <Page {...header} intro={t("transporter.claim.intro")}>
      {job && <JobSummary job={job} />}
      <RecordForm
        title={t("transporter.claim.record")}
        // The stage does not change on a claim, so it is right even after
        // mining.
        fields={RECORD_FIELDS[pickupForm(chain.stage)]}
        flow={flow}
        kept={pendingHere ? keptRecord(pending.payload) : undefined}
        onRecord={claim}
        submit={t("transporter.claim.submit")}
        working={t("transporter.claim.working")}
      />
    </Page>
  );
}
