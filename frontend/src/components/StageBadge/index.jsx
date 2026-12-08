import { Box } from "@mui/material";
import { STAGES } from "./stages";

// The stage's name after six squares, filled up to that stage.
export default function StageBadge({ stage }) {
  const at = STAGES.findIndex((s) => s.key === stage);
  if (at < 0) return <span>{stage}</span>;
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 1,
        whiteSpace: "nowrap",
      }}
    >
      <Box component="span" aria-hidden sx={{ display: "flex", gap: "2px" }}>
        {STAGES.map(({ key }, i) => (
          <Box
            key={key}
            component="span"
            sx={{
              width: 6,
              height: 6,
              borderRadius: "2px",
              bgcolor: i <= at ? "primary.main" : "ui.border",
            }}
          />
        ))}
      </Box>
      {STAGES[at].label}
    </Box>
  );
}
