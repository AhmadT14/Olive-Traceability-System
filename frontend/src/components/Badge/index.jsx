import { Box, Chip } from "@mui/material";

const TONES = {
  neutral: { bgcolor: "ui.divider", color: "text.primary" },
  success: { bgcolor: "ui.successBg", color: "success.main" },
  warning: { bgcolor: "ui.warningBg", color: "warning.main" },
  danger: { bgcolor: "ui.dangerBg", color: "error.main" },
};

// A small pill. `dot` marks a status; roles and products have none.
export default function Badge({ tone = "neutral", dot = false, children }) {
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
  return <Chip component="span" sx={TONES[tone]} label={label} />;
}
