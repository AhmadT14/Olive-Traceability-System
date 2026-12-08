import { Box } from "@mui/material";

// Cards side by side where there is room.
export default function CardGrid({ children, min = 340 }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))`,
        gap: 2,
      }}
    >
      {children}
    </Box>
  );
}
