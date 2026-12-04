import { Box } from "@mui/material";
import PublicHeader from "./PublicHeader";

// A public page whose content is one narrow column: sign in, no role, 404.
export default function CenterPage({ children, width = 460, ...header }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <PublicHeader {...header} />
      <Box
        component="main"
        sx={{
          flex: 1,
          display: "grid",
          alignContent: "center",
          justifyContent: "center",
          gridTemplateColumns: `minmax(0, ${width}px)`,
          gap: 3,
          px: 2,
          py: { xs: 4, sm: 6 },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
