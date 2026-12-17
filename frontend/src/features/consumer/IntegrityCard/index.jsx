import { useState } from "react";
import { Box, Button as MuiButton, Paper, Typography } from "@mui/material";
import { Check, TriangleAlert, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../components/Button";
import TxLink from "../../../components/TxLink";
import { Loading } from "../../../components/State";
import { CHECK_TONES } from "../tones";

const LOOK = {
  verified: ["success.main", "ui.successBg", "ui.successBorder", Check],
  mismatch: ["error.main", "ui.dangerBg", "ui.dangerBorder", X],
};
const WARNING = ["warning.main", "ui.warningBg", "ui.warningBg", TriangleAlert];
const COLORS = { success: "success.main", danger: "error.main" };

// Reserving and releasing a pickup carry no record, so the consumer does not
// see them. These are the events that do.
const PROOF_EVENTS = [
  "BatchCreated",
  "BatchListed",
  "BatchClaimed",
  "HandoverInitiated",
  "ReceiptConfirmed",
];

function Proof({ events, integrity }) {
  const { t } = useTranslation();
  return (
    <Box
      component="ul"
      sx={{ display: "grid", m: 0, mt: 1.5, p: 0, listStyle: "none" }}
    >
      {events.map((event) => {
        const status = event.details
          ? integrity.get(event.txHash.toLowerCase()) || "unverifiable"
          : "none";
        return (
          <Box
            component="li"
            key={`${event.txHash}-${event.name}`}
            sx={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) auto",
              gap: "2px 12px",
              py: 1.25,
              borderTop: 1,
              borderColor: "ui.control",
              fontSize: 13,
              color: "text.secondary",
            }}
          >
            <Box
              component="span"
              sx={{ fontWeight: 600, color: "text.primary" }}
            >
              {t(`events.${event.name}`)}
            </Box>
            <Box
              component="span"
              sx={{
                fontWeight: 600,
                color: COLORS[CHECK_TONES[status]] || "text.secondary",
              }}
            >
              {t(`integrity.status.${status}`)}
            </Box>
            <span>
              <TxLink
                hash={event.txHash}
                copyText={t("copy")}
                copiedText={t("copied")}
              />
            </span>
            <span>
              {t("integrity.block")} {event.blockNumber}
            </span>
          </Box>
        );
      })}
    </Box>
  );
}

// Overall result of GET /batches/:id/verify, with every recorded chain event
// (block and transaction) as proof.
export default function IntegrityCard({ verify, events, integrity }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (verify.loading && !verify.data) {
    return <Loading text={t("integrity.checking")} />;
  }
  const key = verify.data ? verify.data.integrityStatus : "unavailable";
  const [color, bgcolor, borderColor, Icon] = LOOK[key] || WARNING;
  const proof = (events || []).filter((e) => PROOF_EVENTS.includes(e.name));

  return (
    <Paper
      variant="outlined"
      component="section"
      sx={{ p: 2, bgcolor, borderColor }}
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "28px minmax(0, 1fr)",
          columnGap: 1.5,
        }}
      >
        <Box
          aria-hidden
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 28,
            height: 28,
            borderRadius: "50%",
            bgcolor: color,
            color: "background.paper",
          }}
        >
          <Icon size={16} />
        </Box>
        <Box>
          <Typography variant="h2" sx={{ fontSize: 17, color }}>
            {t(`integrity.${key}.title`)}
          </Typography>
          <Typography variant="body2">{t(`integrity.${key}.text`)}</Typography>
          {verify.error && (
            <Button
              variant="secondary"
              size="small"
              onClick={verify.reload}
              sx={{ mt: 1.5 }}
            >
              {t("tryAgain")}
            </Button>
          )}
          {proof.length > 0 && (
            <MuiButton
              size="small"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              sx={{ mt: 1, mx: -0.75, px: 0.75, py: 0.25, fontSize: 14, color }}
            >
              {open ? t("integrity.hideProof") : t("integrity.proof")}
            </MuiButton>
          )}
        </Box>
      </Box>
      {open && <Proof events={proof} integrity={integrity} />}
    </Paper>
  );
}
