import { t } from "../../../i18n";
import { useParams } from "react-router-dom";
import { getBatchChain, prepareRelease, saveRelease } from "../../../api";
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

// Release by job id. The payload keeps batchId so PendingNotice can point
// back here.
const ROUTES = {
  prepare: (payload) => prepareRelease(payload.jobId),
  save: (payload, txHash) => saveRelease(payload.jobId, txHash),
};

// Release page for the transporter who reserved a batch. Only that
// transporter can release it; the farmer or facility that listed the batch
// cannot. `findJobId(batchId)` gives the reserved job's id or null;
// `flowKey` and `pendingKind` are the useTxFlow key and PendingNotice entry.
export default function ReleaseReservation({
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
      findJobId(batchId),
    ]);
    return { chain, jobId };
  });
  const flow = useTxFlow({ key: flowKey, ...ROUTES });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const header = { eyebrow, title: t("reservation.title", { batchId }), back };

  if (flow.step === "done") {
    return (
      <SuccessScreen
        title={t("reservation.done.title")}
        text={t("reservation.done.intro", { batchId })}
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
  if (chain && idle && chain.status !== "Reserved")
    blocker = t("reservation.notReserved");
  else if (chain && idle && !jobId)
    blocker = t("reservation.noJob");

  if (load.loading && (!chain || blocker))
    return <Loading text={t("reservation.loading")} />;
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
    <Page {...header} intro={t("reservation.intro")}>
      <Card>
        {!pending && (
          <FormFooter note={t("reservation.note")}>
            <Button variant="danger" onClick={release} disabled={locked}>
              {locked ? t("reservation.working") : t("reservation.submit")}
            </Button>
          </FormFooter>
        )}
        <TxProgress flow={flow} />
      </Card>
    </Page>
  );
}
