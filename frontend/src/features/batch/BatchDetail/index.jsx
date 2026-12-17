import { formatMinutes } from "../../../utils/format";
import { t } from "../../../i18n";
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
import { placeLabel, reasonLabel } from "../../admin/delayReasons";
import StatusCell from "../../facility/StatusCell";
import { normalizeBatchId } from "../../../utils/batchId";
const BACK = {
  to: "/batches",
  get label() {
    return t("batch.detail.back");
  },
};
const TONES = {
  verified: "success",
  mismatch: "danger",
  incomplete: "warning",
};
const FILE_TONES = {
  verified: "success",
  mismatch: "danger",
  missing: "warning",
};

function IntegrityNotice({ verification }) {
  const status = verification.integrityStatus;
  const changed = verification.events
    .filter((e) => /mismatch|not_found/.test(e.integrity.status))
    .map((e) => eventTitle(e.contractEvent));
  // Hashed chain steps that have no saved record (API.md missingRecords).
  const missing = (verification.missingRecords || []).map((m) =>
    eventTitle(m.contractEvent),
  );
  return (
    <Notice tone={TONES[status] || "warning"}>
      {status === "mismatch"
        ? t("batch.detail.integrity.mismatch", {
            steps:
              [...new Set(changed)].join(t("app.listSeparator")) ||
              t("batch.detail.aFile"),
          })
        : t(`batch.detail.integrity.${status}`) || status}
      {missing.length > 0 &&
        ` ${t("batch.detail.integrity.missingSteps", {
          steps: [...new Set(missing)].join(t("app.listSeparator")),
        })}`}
    </Notice>
  );
}

const DELAY_COLUMNS = [
  {
    key: "leg",
    get label() {
      return t("batch.detail.delayColumns.leg");
    },
    render: (d) => <ParticipantName address={d.target} />,
  },
  {
    key: "reason",
    get label() {
      return t("batch.detail.delayColumns.reason");
    },
    render: (d) => (
      <Badge tone="warning" wrap>
        {reasonLabel(d.reason, d.reasonOther)}
      </Badge>
    ),
  },
  {
    key: "where",
    get label() {
      return t("batch.detail.delayColumns.where");
    },
  },
  {
    key: "minutes",
    get label() {
      return t("batch.detail.delayColumns.delay");
    },
    align: "right",
    render: (d) => formatMinutes(d.minutes),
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
      reasonOther: e.details.values.delay_reason_other,
      where: placeLabel(
        e.details.values.delay_location,
        e.details.values.delay_place,
        e.details.values.delay_location_other,
      ),
    }));
}

const FILE_COLUMNS = [
  {
    key: "file",
    get label() {
      return t("batch.detail.fileColumns.file");
    },
    render: (f) => <FileLink file={f} />,
  },
  {
    key: "step",
    get label() {
      return t("batch.detail.fileColumns.step");
    },
  },
  {
    key: "sha",
    get label() {
      return t("batch.detail.fileColumns.sha");
    },
    render: (f) => `SHA-256 ${shortSha(String(f.sha256))}`,
  },
  {
    key: "status",
    get label() {
      return t("batch.detail.fileColumns.result");
    },
    render: (f) =>
      FILE_TONES[f.status] && (
        <Badge tone={FILE_TONES[f.status]} dot>
          {t(`files.status.${f.status}`)}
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
      title={t("batch.detail.statusNow")}
      action={
        <Button
          variant="secondary"
          size="small"
          to={`/trace/${encodeURIComponent(batch.batchId)}`}
        >
          {t("batch.detail.publicPage")}
        </Button>
      }
    >
      <KvList
        rows={[
          {
            label: t("batch.detail.product"),
            value:
              batch.stage === "Farm"
                ? t("batch.detail.olives")
                : t("batch.detail.oil"),
          },
          {
            label: t("batch.detail.stage"),
            value: <StageBadge stage={batch.stage} />,
          },
          {
            label: t("batch.detail.status"),
            value: <StatusCell batch={batch} />,
          },
          {
            label: t("batch.detail.heldBy"),
            value: <ParticipantName address={batch.custodian} />,
          },
          !isZeroAddress(batch.destination) && {
            label: t("batch.detail.goingTo"),
            value: <ParticipantName address={batch.destination} />,
          },
          !isZeroAddress(batch.pendingTarget) && {
            label: t("batch.detail.waitingFor"),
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
  const batchId = normalizeBatchId(useParams().batchId);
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
      eyebrow={t("batch.general")}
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
          {t("batch.refresh")}
        </RefreshButton>
      }
    >
      {chain.loading && !chain.data && (
        <Loading text={t("batch.detail.loading")} />
      )}
      <ErrorMessage error={chain.error} onRetry={chain.reload} />

      {chain.data && (
        <>
          {verify.data && <IntegrityNotice verification={verify.data} />}
          {verify.loading && !verify.data && (
            <Loading text={t("batch.detail.checking")} />
          )}
          <ErrorMessage error={verify.error} onRetry={verify.reload} />
          <StatusNow batch={chain.data} />
          <QuantityWarnings warnings={verify.data && verify.data.warnings} />
          <Card
            title={t("batch.detail.timeline")}
            count={events.length || undefined}
          >
            {history.loading && !history.data && <Loading />}
            <ErrorMessage error={history.error} onRetry={history.reload} />
            {history.data &&
              (events.length > 0 ? (
                <Timeline events={events} verification={verify.data} />
              ) : (
                <EmptyState>{t("batch.detail.noEvents")}</EmptyState>
              ))}
          </Card>
          {(delays.length > 0 || files.length > 0) && (
            <Box sx={{ display: "grid", gap: 2 }}>
              {delays.length > 0 && (
                <Card
                  title={t("batch.detail.delays")}
                  count={delays.length}
                  flush
                >
                  <Table columns={DELAY_COLUMNS} rows={delays} />
                </Card>
              )}
              {files.length > 0 && (
                <Card
                  title={t("batch.detail.files")}
                  count={files.length}
                  flush
                >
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
