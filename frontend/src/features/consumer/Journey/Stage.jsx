import { useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { useTranslation } from "react-i18next";
import { dateLocale } from "../../../i18n";
import { formatDay } from "../../../utils/format";
import { firstRecordedAt } from "../buildJourney";
import Facility from "../Facility";
import RecordBlock from "../RecordBlock";
import Checks from "./Checks";
import Chevron from "./Chevron";

function Head({ stage: s }) {
  const { t, i18n } = useTranslation();
  const date = firstRecordedAt(s.records);
  return (
    <>
      <Box
        component="span"
        sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}
      >
        <Box
          component="span"
          sx={{
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: s.reached ? "primary.main" : "ui.faintText",
          }}
        >
          {t(`trace.stages.${s.stage}.role`)}
        </Box>
        <Box component="span" sx={{ fontSize: 12, color: "text.secondary" }}>
          {s.reached
            ? date && formatDay(date, dateLocale(i18n.language))
            : t("trace.notYet")}
        </Box>
      </Box>
      <Box
        component="span"
        sx={{
          display: "block",
          fontSize: 17,
          fontWeight: 600,
          color: s.reached ? "text.primary" : "text.secondary",
        }}
      >
        {t(`trace.stages.${s.stage}.title`)}
      </Box>
    </>
  );
}

// One stage of the journey. A reached one opens to show its records.
export default function Stage({ stage: s, startOpen, integrity, files }) {
  const [open, setOpen] = useState(startOpen);

  if (!s.reached) {
    return (
      <Box
        sx={{
          px: 2,
          py: 1.75,
          border: "1px dashed",
          borderColor: "ui.control",
          borderRadius: "12px",
        }}
      >
        <Head stage={s} />
      </Box>
    );
  }
  return (
    <Box
      sx={{
        border: 1,
        borderColor: "ui.control",
        borderRadius: "12px",
        bgcolor: "background.paper",
      }}
    >
      <Box component="h3" sx={{ m: 0, font: "inherit" }}>
        <ButtonBase
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          sx={{
            display: "block",
            width: "100%",
            px: 2,
            py: 1.75,
            borderRadius: "12px",
            fontFamily: "inherit",
            textAlign: "start",
          }}
        >
          <Head stage={s} />
          <Box
            component="span"
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "2px 12px",
              fontSize: 14,
              color: "text.secondary",
            }}
          >
            <Facility address={s.facility} withLocation />
            <Box
              component="span"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.75,
                fontSize: 13,
              }}
            >
              <Checks records={s.records} integrity={integrity} />
              <Chevron open={open} />
            </Box>
          </Box>
        </ButtonBase>
      </Box>
      {open && (
        <Box sx={{ display: "grid", gap: 2, px: 2, pb: 2 }}>
          {s.records.map((event) => (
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
