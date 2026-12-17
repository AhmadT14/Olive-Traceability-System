import { useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { useTranslation } from "react-i18next";
import Badge from "../../../components/Badge";
import { categoryText } from "../../../forms/categories";
import Facility from "../Facility";
import RecordBlock from "../RecordBlock";
import Chevron from "./Chevron";
import { recordGrid } from "./recordGrid";

// How long, why and where the trip was late, from its delivery record.
function DelayPill({ records }) {
  const { t } = useTranslation();
  const late = records.find(
    (e) => e.details && Number(e.details.values.delay_minutes) > 0,
  );
  if (!late) return null;
  const values = late.details.values;
  const minutes = values.delay_minutes;
  const reason =
    values.delay_reason &&
    categoryText(
      "delay_reason",
      values.delay_reason,
      values.delay_reason_other,
    );
  const place = values.delay_location
    ? categoryText(
        "delay_location",
        values.delay_location,
        values.delay_location_other,
      )
    : values.delay_place;
  return (
    <Badge tone="warning" wrap>
      {t("trace.delayed", { minutes })}
      {reason && ` · ${reason}`}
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
          sx={{ display: "grid", justifyItems: "start", gap: 0.5, minWidth: 0 }}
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
