import { Box } from "@mui/material";

// A small muted line, for example under a status in a table.
export default function Dim({ children }) {
  return (
    <Box
      component="span"
      sx={{ display: "block", mt: 0.25, fontSize: 13, color: "text.secondary" }}
    >
      {children}
    </Box>
  );
}
