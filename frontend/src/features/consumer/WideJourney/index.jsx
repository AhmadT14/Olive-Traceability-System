import { useState } from "react";
import { Box, Paper, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { buildJourney } from "../buildJourney";
import Facility from "../Facility";
import Checks from "../Journey/Checks";
import Leg from "../Journey/Leg";
import { recordGrid } from "../Journey/recordGrid";
import RecordBlock from "../RecordBlock";
import StageStrip from "./StageStrip";

// Everything recorded for one stage: how the batch came, then its records.
function StagePanel({ stage: s, integrity, files }) {
  const { t } = useTranslation();
  return (
    <Paper variant="outlined" sx={{ minWidth: 0, p: 3 }}>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 1,
          mb: 2,
        }}
      >
        <div>
          <Typography variant="display" component="h3">
            {t(`trace.stages.${s.stage}.title`)}
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>
            {s.reached ? (
              <Facility address={s.facility} withLocation />
            ) : (
              t("trace.onTheWay")
            )}
          </Typography>
        </div>
        {s.reached && <Checks records={s.records} integrity={integrity} />}
      </Box>
      {s.legIn && (
        <Leg
          leg={s.legIn}
          integrity={integrity}
          files={files}
          startOpen={!s.reached}
        />
      )}
      {s.records.length > 0 && (
        <Box sx={{ ...recordGrid, mt: 2 }}>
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
    </Paper>
  );
}

// The journey on a wide screen: the stages in a row, and the records of the
// picked one under them, next to `aside`. Starts on the latest stage.
export default function WideJourney({ events, integrity, files, aside }) {
  const { t } = useTranslation();
  const stages = buildJourney(events);
  const reached = stages.filter((s) => s.reached).length;
  const [picked, setPicked] = useState(null);
  const selected = picked ?? Math.max(reached - 1, 0);

  return (
    <Box component="section" sx={{ display: "grid", gap: 2.5 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
        }}
      >
        <Typography variant="display">{t("trace.journeyTitle")}</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("trace.reached", { count: reached })}
        </Typography>
      </Box>
      <Paper variant="outlined" sx={{ p: 1 }}>
        <StageStrip
          stages={stages}
          integrity={integrity}
          selected={selected}
          onSelect={setPicked}
        />
      </Paper>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 340px",
          alignItems: "start",
          gap: 2.5,
        }}
      >
        <StagePanel
          key={selected}
          stage={stages[selected]}
          integrity={integrity}
          files={files}
        />
        <Box component="aside" sx={{ display: "grid", gap: 2.5 }}>
          {aside}
        </Box>
      </Box>
    </Box>
  );
}
