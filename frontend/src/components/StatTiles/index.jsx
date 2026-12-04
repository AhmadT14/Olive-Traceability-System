import { Box, Paper } from "@mui/material";
import { Link } from "react-router-dom";
import { FONT_MONO } from "../../theme/fonts";
import FilledGrid from "../FilledGrid";

const TONES = { warning: "warning.main", success: "success.main" };

// Key numbers in one strip, in full rows on a narrow screen. Each item is { label, value, to?, tone? }; `to`
// links the cell to the page that lists those items. A null value shows
// `missing`. The tone only colors a number above 0.
export default function StatTiles({ items, missing = "Not available" }) {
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
                          fontSize: 34,
                          lineHeight: 1,
                        }
                      : { fontWeight: 600 }
                  }
                >
                  {known ? item.value : missing}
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
