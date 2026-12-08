import { Box, Paper, Typography } from "@mui/material";

// A white box with an optional head: title, `count` next to it and `action`
// on the other side. `flush` drops the padding, for a table that fills it.
export default function Card({
  title,
  count,
  action,
  flush = false,
  children,
  sx,
}) {
  return (
    <Paper variant="outlined" component="section" sx={{ minWidth: 0, ...sx }}>
      {(title || action) && (
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            px: 2.5,
            py: 2,
            borderBottom: 1,
            borderColor: "ui.divider",
          }}
        >
          <Typography variant="h2">
            {title}
            {count !== undefined && (
              <Typography
                variant="mono"
                sx={{ ml: 1.25, fontSize: 13, color: "ui.faintText" }}
              >
                {count}
              </Typography>
            )}
          </Typography>
          {action}
        </Box>
      )}
      <Box sx={flush ? undefined : { p: 2.5 }}>{children}</Box>
    </Paper>
  );
}
