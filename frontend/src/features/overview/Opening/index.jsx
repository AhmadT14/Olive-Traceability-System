import { Box, Typography } from "@mui/material";
import { useShrink } from "./useShrink";

// Top of the overviews: the greeting, the title and the page's buttons, with
// free space above them. The text starts large and settles into a normal page
// header while that space scrolls away. The row itself moves with the page, so
// its distance to the numbers under it never changes.
export default function Opening({ greeting, title, actions }) {
  const { box, row, text, buttons } = useShrink(`${greeting}|${title}`);
  return (
    <Box component="header" ref={box} sx={{ pt: "max(24vh, 120px)" }}>
      <Box
        ref={row}
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Box ref={text} sx={{ minWidth: 0, transformOrigin: "left bottom" }}>
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", overflowWrap: "anywhere" }}
          >
            {greeting}
          </Typography>
          <Typography
            variant="h1"
            sx={{
              fontSize: { xs: "2rem", md: "2.5rem" },
              overflowWrap: "anywhere",
            }}
          >
            {title}
          </Typography>
        </Box>
        <Box ref={buttons} sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {actions}
        </Box>
      </Box>
    </Box>
  );
}
