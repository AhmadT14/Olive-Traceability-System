import { Box, Chip } from "@mui/material";

const TONES = {
  neutral: { bgcolor: "ui.divider", color: "text.primary" },
  success: { bgcolor: "ui.successBg", color: "success.main" },
  warning: { bgcolor: "ui.warningBg", color: "warning.main" },
  danger: { bgcolor: "ui.dangerBg", color: "error.main" },
};

// Long text (typed by people) breaks onto more lines inside its box instead
// of running past the card on a phone.
const WRAP = {
  maxWidth: "100%",
  borderRadius: "10px",
  "& .MuiChip-label": { whiteSpace: "normal", overflowWrap: "anywhere" },
};

// A small pill. `dot` marks a status; roles and products have none. `wrap`
// for text that can be long.
export default function Badge({
  tone = "neutral",
  dot = false,
  wrap = false,
  children,
}) {
  const label = dot ? (
    <Box
      component="span"
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}
    >
      <Box
        component="span"
        sx={{
          flexShrink: 0,
          width: 6,
          height: 6,
          borderRadius: "50%",
          bgcolor: "currentColor",
        }}
      />
      {children}
    </Box>
  ) : (
    children
  );
  return (
    <Chip
      component="span"
      sx={wrap ? { ...TONES[tone], ...WRAP } : TONES[tone]}
      label={label}
    />
  );
}
