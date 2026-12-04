import { Box, ButtonBase } from "@mui/material";
import { useTranslation } from "react-i18next";
import { dateLocale } from "../../../i18n";
import { formatDay } from "../../../utils/format";
import { firstRecordedAt } from "../buildJourney";
import { hasChanged } from "../changed";
import Facility from "../Facility";
import { canOpen } from "./canOpen";

const DOT = 18;

// The line from this stage's dot to the next one.
function Line({ solid }) {
  return (
    <Box
      aria-hidden
      sx={{
        position: "absolute",
        top: 16 + DOT / 2 - 1,
        left: 16 + DOT + 6,
        right: -10,
        borderTop: solid ? "2px solid" : "2px dashed",
        borderColor: solid ? "primary.main" : "ui.dashed",
      }}
    />
  );
}

function StageButton({ stage: s, changed, selected, onSelect }) {
  const { t, i18n } = useTranslation();
  const date = firstRecordedAt(s.records);
  const open = canOpen(s);
  const color = changed ? "error.main" : "primary.main";
  return (
    <ButtonBase
      onClick={onSelect}
      disabled={!open}
      aria-pressed={open ? selected : undefined}
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "flex-start",
        width: "100%",
        height: "100%",
        p: 2,
        borderRadius: "12px",
        bgcolor: selected ? "ui.sidebar" : undefined,
        fontFamily: "inherit",
        fontSize: 13,
        textAlign: "start",
        color: "text.secondary",
        "&:hover": { bgcolor: selected ? "ui.sidebar" : "ui.rowHover" },
      }}
    >
      <Box
        component="span"
        sx={(theme) => ({
          width: DOT,
          height: DOT,
          mb: 1.5,
          border: 2,
          borderColor: s.reached || changed ? color : "ui.dashed",
          borderRadius: "50%",
          bgcolor: s.reached ? color : "background.paper",
          boxShadow: selected
            ? `0 0 0 4px ${theme.palette.ui[changed ? "dangerBorder" : "successBorder"]}`
            : undefined,
        })}
      />
      <Box
        component="span"
        sx={{
          fontSize: 16,
          fontWeight: 600,
          color: open ? "text.primary" : "text.secondary",
        }}
      >
        {t(`trace.stages.${s.stage}.role`)}
      </Box>
      {s.reached && <Facility address={s.facility} />}
      <span>
        {s.reached
          ? date && formatDay(date, dateLocale(i18n.language))
          : s.legIn
            ? t("trace.onTheWay")
            : t("trace.notYet")}
      </span>
      {changed && (
        <Box component="span" sx={{ fontWeight: 600, color: "error.main" }}>
          {t("trace.changed")}
        </Box>
      )}
    </ButtonBase>
  );
}

// The six stages from left to right (right to left in Arabic). A stage that
// was reached, or that the batch is on its way to, can be picked.
export default function StageStrip({
  stages,
  integrity,
  selected,
  onSelect,
}) {
  const { t } = useTranslation();
  return (
    <Box
      component="ol"
      aria-label={t("trace.journeyTitle")}
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
        m: 0,
        p: 0,
        listStyle: "none",
      }}
    >
      {stages.map((s, i) => (
        <Box component="li" key={s.stage} sx={{ position: "relative" }}>
          <StageButton
            stage={s}
            changed={hasChanged(
              [...s.records, ...(s.legIn ? s.legIn.records : [])],
              integrity,
            )}
            selected={i === selected}
            onSelect={() => onSelect(i)}
          />
          {i < stages.length - 1 && <Line solid={stages[i + 1].reached} />}
        </Box>
      ))}
    </Box>
  );
}
