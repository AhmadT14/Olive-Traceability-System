import { Box } from "@mui/material";
import { useParams } from "react-router-dom";
import { getBatchChain, getBatchHistory, verifyBatch } from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import Badge from "../../../components/Badge";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import FileLink from "../../../components/FileLink";
import KvList from "../../../components/KvList";
import Notice from "../../../components/Notice";
import Page from "../../../components/Page";
import ParticipantName from "../../../components/ParticipantName";
import QuantityWarnings from "../../../components/QuantityWarnings";
import RefreshButton from "../../../components/RefreshButton";
import StageBadge from "../../../components/StageBadge";
import Table from "../../../components/Table";
import Timeline from "../../../components/Timeline";
import { eventTitle } from "../../../components/Timeline/events";
import { Loading, EmptyState, ErrorMessage } from "../../../components/State";
import { fileChecksOf } from "../../../utils/fileChecks";
import { isZeroAddress, shortSha } from "../../../utils/format";
import { reasonLabel } from "../../admin/delayReasons";
import { TEXT as ADMIN } from "../../admin/strings";
import StatusCell from "../../facility/StatusCell";
import { TEXT } from "../strings";

const T = TEXT.detail;
const BACK = { to: "/batches", label: T.back };
const TONES = { verified: "success", mismatch: "danger", incomplete: "warning" };
const FILE_STATUS = {
  verified: ["success", "Matches"],
  mismatch: ["danger", "Changed"],
  missing: ["warning", "Missing"],
};

function IntegrityNotice({ verification }) {
  const status = verification.integrityStatus;
  const changed = verification.events
    .filter((e) => /mismatch|not_found/.test(e.integrity.status))
    .map((e) => eventTitle(e.contractEvent));
  return (
    <Notice tone={TONES[status] || "warning"}>
      {status === "mismatch"
        ? T.integrity.mismatch([...new Set(changed)].join(", ") || "a file")
        : T.integrity[status] || status}
    </Notice>
  );
}

const DELAY_COLUMNS = [
  {
    key: "leg",
    label: T.delayColumns.leg,
    render: (d) => <ParticipantName address={d.target} />,
  },
  {
    key: "reason",
    label: T.delayColumns.reason,
    render: (d) => <Badge tone="warning">{reasonLabel(d.reason)}</Badge>,
  },
  { key: "where", label: T.delayColumns.where },
  {
    key: "minutes",
    label: T.delayColumns.delay,
    align: "right",
    render: (d) => ADMIN.delays.minutes(d.minutes),
  },
];

function delaysOf(events) {
  return events
    .filter((e) => e.details && Number(e.details.values.delay_minutes) > 0)
    .map((e) => ({
      id: e.txHash,
      target: e.args.targetAddress,
      minutes: Number(e.details.values.delay_minutes),
      reason: e.details.values.delay_reason,
      where: e.details.values.delay_location || "",
    }));
}

const FILE_COLUMNS = [
  {
    key: "file",
    label: T.fileColumns.file,
    render: (f) => <FileLink file={f} />,
  },
  { key: "step", label: T.fileColumns.step },
  {
    key: "sha",
    label: T.fileColumns.sha,
    render: (f) => `SHA-256 ${shortSha(String(f.sha256))}`,
  },
  {
    key: "status",
    label: T.fileColumns.result,
    render: (f) =>
      FILE_STATUS[f.status] && (
        <Badge tone={FILE_STATUS[f.status][0]} dot>
          {FILE_STATUS[f.status][1]}
        </Badge>
      ),
  },
];

function filesOf(events, verification) {
  const checks = fileChecksOf(verification);
  return events.flatMap((e) =>
    ((e.details && e.details.values.attachments) || []).map((f) => {
      const byFile = checks.get(e.txHash.toLowerCase());
      return {
        ...f,
        id: `${e.txHash}-${f.sha256}`,
        step: eventTitle(e.name),
        status: byFile && byFile.get(String(f.sha256).toLowerCase()),
      };
    }),
  );
}

function StatusNow({ batch }) {
  return (
    <Card
      title={T.statusNow}
      action={
        <Button
          variant="secondary"
          size="small"
          to={`/trace/${encodeURIComponent(batch.batchId)}`}
        >
          {T.publicPage}
        </Button>
      }
    >
      <KvList
        rows={[
          { label: T.product, value: batch.stage === "Farm" ? T.olives : T.oil },
          { label: T.stage, value: <StageBadge stage={batch.stage} /> },
          { label: T.status, value: <StatusCell batch={batch} /> },
          {
            label: T.heldBy,
            value: <ParticipantName address={batch.custodian} />,
          },
          !isZeroAddress(batch.destination) && {
            label: T.goingTo,
            value: <ParticipantName address={batch.destination} />,
          },
          !isZeroAddress(batch.pendingTarget) && {
            label: T.waitingFor,
            value: <ParticipantName address={batch.pendingTarget} />,
          },
        ]}
      />
    </Card>
  );
}

// One batch for members: where it is, the check of its records and every
// step on the chain.
export default function BatchDetail() {
  const { batchId } = useParams();
  const chain = useLoad(["batch", batchId, "chain"], () =>
    getBatchChain(batchId),
  );
  const history = useLoad(["batch", batchId, "history"], () =>
    getBatchHistory(batchId),
  );
  const verify = useLoad(["batch", batchId, "verify"], () =>
    verifyBatch(batchId),
  );
  const events = (history.data && history.data.events) || [];
  const delays = delaysOf(events);
  const files = filesOf(events, verify.data);
  const loading = chain.loading || history.loading || verify.loading;

  return (
    <Page
      eyebrow={TEXT.general}
      title={batchId}
      back={BACK}
      actions={
        <RefreshButton
          loading={loading}
          onClick={() => {
            chain.reload();
            history.reload();
            verify.reload();
          }}
        >
          {TEXT.refresh}
        </RefreshButton>
      }
    >
      {chain.loading && !chain.data && <Loading text={T.loading} />}
      <ErrorMessage error={chain.error} onRetry={chain.reload} />

      {chain.data && (
        <>
          {verify.data && <IntegrityNotice verification={verify.data} />}
          {verify.loading && !verify.data && <Loading text={T.checking} />}
          <ErrorMessage error={verify.error} onRetry={verify.reload} />
          <StatusNow batch={chain.data} />
          <QuantityWarnings warnings={verify.data && verify.data.warnings} />
          <Card title={T.timeline} count={events.length || undefined}>
            {history.loading && !history.data && <Loading />}
            <ErrorMessage error={history.error} onRetry={history.reload} />
            {history.data &&
              (events.length > 0 ? (
                <Timeline events={events} verification={verify.data} />
              ) : (
                <EmptyState>{T.noEvents}</EmptyState>
              ))}
          </Card>
          {(delays.length > 0 || files.length > 0) && (
            <Box sx={{ display: "grid", gap: 2 }}>
              {delays.length > 0 && (
                <Card title={T.delays} count={delays.length} flush>
                  <Table columns={DELAY_COLUMNS} rows={delays} />
                </Card>
              )}
              {files.length > 0 && (
                <Card title={T.files} count={files.length} flush>
                  <Table columns={FILE_COLUMNS} rows={files} />
                </Card>
              )}
            </Box>
          )}
        </>
      )}
    </Page>
  );
}
