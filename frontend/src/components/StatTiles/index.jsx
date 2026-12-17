import { t } from "../../i18n";
import { Box, Paper } from "@mui/material";
import { Link } from "react-router-dom";
import { FONT_MONO } from "../../theme/fonts";
import FilledGrid from "../FilledGrid";

const TONES = { warning: "warning.main", success: "success.main" };

// "14 h 5 min" with large numbers and small units. A number never leaves its
// unit, and plain numbers stay as they are.
function Value({ value }) {
  const parts = String(value).match(/[\d.,]+ [a-z]+/gi);
  if (!parts) return value;
  return (
    <Box
      component="span"
      sx={{ display: "flex", flexWrap: "wrap", columnGap: 1, rowGap: 1 }}
    >
      {parts.map((part) => {
        const [number, unit] = part.split(" ");
        return (
          <Box component="span" key={unit} sx={{ whiteSpace: "nowrap" }}>
            {number}{" "}
            <Box
              component="span"
              sx={{
                ml: -1.75,
                fontFamily: "fontFamily",
                fontSize: 16,
                color: "text.secondary",
              }}
            >
              {unit}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

// Key numbers in one strip, in full rows on a narrow screen. Each item is { label, value, to?, tone? }; `to`
// links the cell to the page that lists those items. A null value shows
// `missing`. The tone only colors a number above 0.
export default function StatTiles({ items, missing = t("app.notAvailable") }) {
  return (
    <Paper variant="outlined" sx={{ overflow: "hidden" }}>
      <FilledGrid
        component="ul"
        min={170}
        minPair={130}
        sx={{ m: 0, p: 0, listStyle: "none" }}
      >
        {items.map((item) => {
          const known = item.value !== null && item.value !== undefined;
          const link = item.to ? { component: Link, to: item.to } : {};
          const color =
            (Number(item.value) > 0 && TONES[item.tone]) || "text.primary";
          return (
            <Box
              component="li"
              key={item.label}
              sx={(theme) => ({
                boxShadow: `1px 0 0 ${theme.palette.ui.border}, 0 1px 0 ${theme.palette.ui.border}`,
              })}
            >
              <Box
                {...link}
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 0.75,
                  height: "100%",
                  // The number's size follows the tile's width (cqi below),
                  // so "12 h 35 min" stays on one line on a phone.
                  containerType: "inline-size",
                  px: 2.75,
                  py: 2.5,
                  color: "text.secondary",
                  fontSize: 14,
                  textDecoration: "none",
                  "&[href]:hover": { bgcolor: "ui.rowHover" },
                  "&:focus-visible": { outlineOffset: -2 },
                }}
              >
                <Box
                  component="span"
                  sx={
                    known
                      ? {
                          color,
                          fontFamily: FONT_MONO,
                          fontWeight: 500,
                          fontSize: "min(34px, 22cqi)",
                          lineHeight: 1.1,
                        }
                      : { fontWeight: 600 }
                  }
                >
                  {known ? <Value value={item.value} /> : missing}
                </Box>
                <span>{item.label}</span>
              </Box>
            </Box>
          );
        })}
      </FilledGrid>
    </Paper>
  );
}
