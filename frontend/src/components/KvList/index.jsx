import { Box } from "@mui/material";
import { FONT_MONO } from "../../theme/fonts";

// Label and value rows: [{ label, value, mono }]. Rows without a value are
// left out.
export default function KvList({ rows, labelWidth = 140 }) {
  return (
    <Box
      component="dl"
      sx={{ m: 0, "& > div:first-of-type": { borderTop: 0 } }}
    >
      {rows
        .filter((r) => r && r.value !== null && r.value !== undefined)
        .map((row) => (
          <Box
            key={row.label}
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                sm: `${labelWidth}px minmax(0, 1fr)`,
              },
              columnGap: 2,
              py: 1.25,
              borderTop: 1,
              borderColor: "ui.divider",
              fontSize: 15,
            }}
          >
            <Box component="dt" sx={{ color: "text.secondary", fontSize: 14 }}>
              {row.label}
            </Box>
            <Box
              component="dd"
              sx={{
                m: 0,
                overflowWrap: "anywhere",
                ...(row.mono && { fontFamily: FONT_MONO, fontSize: 14 }),
              }}
            >
              {row.value}
            </Box>
          </Box>
        ))}
    </Box>
  );
}
