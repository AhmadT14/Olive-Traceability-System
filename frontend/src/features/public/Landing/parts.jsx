import { Box, Typography } from "@mui/material";
import { FONT_MONO } from "../../../theme/fonts";

// The title of a section: a small line and a serif heading under it.
export function Title({ eyebrow, children, gold = false }) {
  return (
    <div>
      <Typography
        variant="overline"
        sx={{ mb: 2, fontSize: 13, ...(gold && { color: "ui.accent" }) }}
      >
        {eyebrow}
      </Typography>
      <Typography
        variant="display"
        sx={{ fontSize: { xs: 32, sm: 40 }, textWrap: "balance" }}
      >
        {children}
      </Typography>
    </div>
  );
}

// 01, 02, 03 in front of list items.
export function Count({ index }) {
  return (
    <Box
      component="span"
      sx={{ fontFamily: FONT_MONO, fontSize: 13, color: "ui.faintText" }}
    >
      {String(index + 1).padStart(2, "0")}
    </Box>
  );
}
