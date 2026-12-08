import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { buildJourney } from "../buildJourney";
import Leg from "./Leg";
import Stage from "./Stage";

// Farm to retailer, one card per stage on a line. Stages not reached yet are
// dashed. The latest stage starts open.
export default function Journey({ events, integrity, files }) {
  const { t } = useTranslation();
  const stages = buildJourney(events);
  const reached = stages.filter((s) => s.reached).length;

  return (
    <section>
      <Box
        sx={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 2,
          mb: 1,
        }}
      >
        <Typography variant="display" sx={{ fontSize: 26 }}>
          {t("trace.journeyTitle")}
        </Typography>
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
          {t("trace.reached", { count: reached })}
        </Typography>
      </Box>
      <Box component="ol" sx={{ m: 0, p: 0, listStyle: "none" }}>
        {stages.map((s, i) => {
          const last = i === stages.length - 1;
          const onward = !last && stages[i + 1].reached;
          return (
            <Box
              component="li"
              key={s.stage}
              sx={{
                display: "grid",
                gridTemplateColumns: "16px minmax(0, 1fr)",
                columnGap: 1.75,
              }}
            >
              <Box
                aria-hidden
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                }}
              >
                <Box
                  sx={{
                    flexShrink: 0,
                    width: 14,
                    height: 14,
                    mt: 2.25,
                    border: 2,
                    borderColor: s.reached ? "primary.main" : "ui.dashed",
                    borderRadius: "50%",
                    bgcolor: s.reached ? "primary.main" : "background.default",
                  }}
                />
                {!last && (
                  <Box
                    sx={{
                      flex: 1,
                      borderLeft: onward ? "2px solid" : "2px dashed",
                      borderColor: onward ? "primary.main" : "ui.dashed",
                    }}
                  />
                )}
              </Box>
              <Box sx={{ pb: last ? 0 : 1.5 }}>
                {s.legIn && (
                  <Leg leg={s.legIn} integrity={integrity} files={files} />
                )}
                <Stage
                  stage={s}
                  startOpen={i === reached - 1}
                  integrity={integrity}
                  files={files}
                />
              </Box>
            </Box>
          );
        })}
      </Box>
    </section>
  );
}
