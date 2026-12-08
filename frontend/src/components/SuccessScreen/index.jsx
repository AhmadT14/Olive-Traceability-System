import { Box, Paper, Typography } from "@mui/material";
import { Check } from "lucide-react";
import KvList from "../KvList";

// Replaces a form once its record is saved: what happened, the facts (KvList
// rows) and the buttons for what comes next (`actions`).
export default function SuccessScreen({
  title,
  text,
  rows,
  actions,
  children,
}) {
  return (
    <Paper
      variant="outlined"
      component="section"
      sx={{
        display: "grid",
        gridTemplateColumns: "40px minmax(0, 1fr)",
        columnGap: 2,
        p: { xs: 2.5, sm: 3.5 },
      }}
    >
      <Box
        aria-hidden
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 40,
          height: 40,
          borderRadius: "50%",
          bgcolor: "success.main",
          color: "success.contrastText",
        }}
      >
        <Check size={20} />
      </Box>
      <Box role="status">
        <Typography variant="display" component="h1">
          {title}
        </Typography>
        {text && (
          <Typography sx={{ mt: 0.75, color: "text.secondary" }}>
            {text}
          </Typography>
        )}
      </Box>
      <Box sx={{ gridColumn: { xs: "1 / -1", sm: 2 }, mt: 2 }}>
        {rows && <KvList rows={rows} />}
        {children}
        {actions && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 2.5 }}>
            {actions}
          </Box>
        )}
      </Box>
    </Paper>
  );
}
