import { Box } from "@mui/material";

// Fields side by side where there is room.
export default function FormGrid({ children, min = 260 }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))`,
        alignItems: "start",
        gap: "16px 20px",
      }}
    >
      {children}
    </Box>
  );
}
