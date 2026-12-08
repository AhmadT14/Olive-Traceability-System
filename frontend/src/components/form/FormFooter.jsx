import { Box, Typography } from "@mui/material";

// Bottom of a form card: a note on one side, the buttons on the other.
export default function FormFooter({ note, children }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
        mt: 2.5,
        pt: 2,
        borderTop: 1,
        borderColor: "ui.divider",
        // Alone in its card there is nothing to separate it from.
        "&:first-of-type": { mt: 0, pt: 0, borderTop: 0 },
      }}
    >
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {note}
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>{children}</Box>
    </Box>
  );
}
