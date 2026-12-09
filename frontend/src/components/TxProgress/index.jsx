import { t } from "../../i18n";
import { useEffect, useState } from "react";
import { Box, Stack, Typography } from "@mui/material";
import { TX_STEPS } from "../../wallet/useTxFlow";
import Button from "../Button";
import Notice from "../Notice";
import QuantityWarnings from "../QuantityWarnings";
import TxLink from "../TxLink";

function stepStatus(flow, index) {
  if (flow.step === "done") return "done";
  const current =
    flow.step === "error"
      ? flow.failedStep
      : flow.step === "review"
        ? "wallet"
        : flow.step;
  const at = TX_STEPS.findIndex((s) => s.key === current);
  if (index < at) return "done";
  if (index > at) return "todo";
  return flow.step === "error" ? "failed" : "active";
}

const BAR = {
  done: "success.main",
  active: "ui.accent",
  failed: "error.main",
  todo: "ui.border",
};

// Written for a real network, where a block takes seconds and a busy network
// or a low fee can keep a transaction waiting much longer.
const SLOW_MS = 5 * 60 * 1000;

// Shown while mining takes too long. It keeps waiting: the transaction can
// still be mined, so it is not marked failed and no resend is offered.
function SlowMining() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return <Notice>{t("tx.slow")}</Notice>;
}

// Progress of a useTxFlow run, with the retry button for a failed save.
export default function TxProgress({ flow }) {
  if (flow.step === "idle") return null;

  return (
    <Stack spacing={1.5} sx={{ mt: 2.5 }}>
      <Box
        component="ol"
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 1,
          m: 0,
          p: 0,
          listStyle: "none",
        }}
      >
        {TX_STEPS.map((s, i) => {
          const status = stepStatus(flow, i);
          const now = status === "active" || status === "failed";
          return (
            <Box
              component="li"
              key={s.key}
              aria-current={now ? "step" : undefined}
              sx={{
                fontSize: 13,
                fontWeight: now ? 600 : 400,
                color: now ? "text.primary" : "text.secondary",
                "&::before": {
                  content: '""',
                  display: "block",
                  height: 4,
                  mb: 0.75,
                  borderRadius: 2,
                  bgcolor: BAR[status],
                },
              }}
            >
              {s.label}
            </Box>
          );
        })}
      </Box>
      {flow.txHash && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("tx.transaction")} <TxLink hash={flow.txHash} />
        </Typography>
      )}
      {flow.step === "mining" && <SlowMining key={flow.txHash} />}
      {flow.step === "review" && (
        <Stack spacing={1.25}>
          <QuantityWarnings warnings={flow.warnings} />
          <Typography variant="body2">{t("tx.review.text")}</Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Button onClick={flow.proceed}>{t("tx.review.sign")}</Button>
            <Button variant="secondary" onClick={flow.cancel}>
              {t("tx.review.change")}
            </Button>
          </Box>
        </Stack>
      )}
      {flow.error && (
        <Notice tone="danger" role="alert">
          {flow.error.message}
        </Notice>
      )}
      {flow.pending && (
        <Notice
          action={
            <Button onClick={flow.retrySave} disabled={flow.busy} size="small">
              {t("tx.retry")}
            </Button>
          }
        >
          {flow.pending.payload.batchId
            ? t("tx.pendingBatch", { batchId: flow.pending.payload.batchId })
            : t("tx.pending")}
        </Notice>
      )}
      {flow.step === "done" && (
        <Typography
          role="status"
          sx={{ fontWeight: 600, color: "success.main" }}
        >
          {t("tx.saved")}
        </Typography>
      )}
    </Stack>
  );
}
