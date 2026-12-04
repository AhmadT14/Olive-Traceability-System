import { useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { useTranslation } from "react-i18next";
import Badge from "../../../components/Badge";
import { DELAY_REASONS } from "../../../forms/fields";
import { useTexts } from "../../../i18n/useTexts";
import Facility from "../Facility";
import RecordBlock from "../RecordBlock";
import Chevron from "./Chevron";
import { recordGrid } from "./recordGrid";

const REASONS = Object.fromEntries(
  DELAY_REASONS.map((r) => [r.value, r.label]),
);

// How long, why and where the trip was late, from its delivery record.
function DelayPill({ records }) {
  const { t } = useTranslation();
  const choices = useTexts()("choices");
  const late = records.find(
    (e) => e.details && Number(e.details.values.delay_minutes) > 0,
  );
  if (!late) return null;
  const {
    delay_minutes: minutes,
    delay_reason: reason,
    delay_location: place,
  } = late.details.values;
  return (
    <Badge tone="warning">
      {t("trace.delayed", { minutes })}
      {reason && ` · ${choices[reason] || REASONS[reason] || reason}`}
      {place && (
        <>
          {" · "}
          <bdi>{place}</bdi>
        </>
      )}
    </Badge>
  );
}

// The transport that brought the batch to a stage. Its records stand side by
// side where there is room.
export default function Leg({ leg, integrity, files, startOpen = false }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(startOpen);
  return (
    <Box sx={{ mb: 1, borderRadius: "10px", bgcolor: "ui.divider" }}>
      <ButtonBase
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        sx={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 1,
          width: "100%",
          px: 1.5,
          py: 1.25,
          borderRadius: "10px",
          fontFamily: "inherit",
          fontSize: 13,
          textAlign: "start",
          color: "text.secondary",
        }}
      >
        <Box
          component="span"
          sx={{ display: "grid", justifyItems: "start", gap: 0.5 }}
        >
          <span>
            {leg.delivered
              ? t("trace.transport.by")
              : t("trace.transport.inTransit")}{" "}
            <Facility address={leg.transporter} />
          </span>
          <DelayPill records={leg.records} />
        </Box>
        <Box
          component="span"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 0.5,
            fontWeight: 600,
            color: "primary.dark",
          }}
        >
          {t("trace.transport.details")} <Chevron open={open} />
        </Box>
      </ButtonBase>
      {open && (
        <Box sx={{ ...recordGrid, px: 1.5, pb: 1.5 }}>
          {leg.records.map((event) => (
            <RecordBlock
              key={`${event.txHash}-${event.name}`}
              event={event}
              integrity={integrity}
              files={files}
            />
          ))}
        </Box>
      )}
    </Box>
  );
}
