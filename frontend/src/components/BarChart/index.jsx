import { Box, Typography } from "@mui/material";
import { FONT_MONO } from "../../theme/fonts";

const number = { fontFamily: FONT_MONO, fontSize: 12, color: "text.primary" };

function Row({ label, value, share }) {
  return (
    <Box
      component="li"
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 110px) minmax(0, 1fr) auto",
        alignItems: "center",
        gap: 1.5,
        py: 0.625,
        fontSize: 13,
        color: "text.secondary",
      }}
    >
      <Box component="span" sx={{ overflowWrap: "anywhere" }}>
        {label}
      </Box>
      <Box
        component="span"
        aria-hidden
        sx={{
          height: 12,
          borderRadius: 999,
          bgcolor: "ui.sidebar",
          overflow: "hidden",
        }}
      >
        <Box
          component="span"
          sx={{
            display: "block",
            height: "100%",
            borderRadius: 999,
            bgcolor: "ui.chart",
          }}
          style={{ width: share }}
        />
      </Box>
      <Box component="span" sx={{ ...number, minWidth: 24, textAlign: "end" }}>
        {value.toLocaleString()}
      </Box>
    </Box>
  );
}

function Column({ label, value, share }) {
  return (
    <Box
      component="li"
      sx={{
        flex: 1,
        minWidth: 0,
        fontSize: 12,
        textAlign: "center",
        color: "text.secondary",
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 0.75,
          height: 180,
          mb: 1,
          borderBottom: 1,
          borderColor: "ui.border",
        }}
      >
        <Box component="span" sx={number}>
          {value.toLocaleString()}
        </Box>
        <Box
          aria-hidden
          sx={{
            width: "70%",
            maxWidth: 36,
            // Leaves room for the number above a full bar.
            maxHeight: "calc(100% - 26px)",
            borderRadius: "6px 6px 0 0",
            bgcolor: value > 0 ? "ui.chart" : "ui.border",
          }}
          style={{ height: value > 0 ? share : 2 }}
        />
      </Box>
      {label}
    </Box>
  );
}

// One series of bars from [{ label, short, value }], with every value
// written next to its bar. `horizontal` is for categories with long names;
// months stand side by side. `unit` is { one, other } ("batch", "batches").
export default function BarChart({
  data,
  unit,
  title,
  horizontal = false,
  emptyText,
}) {
  const max = Math.max(0, ...data.map((d) => d.value));
  if (max === 0) {
    return (
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {emptyText}
      </Typography>
    );
  }
  const Bar = horizontal ? Row : Column;
  return (
    <Box
      component="ul"
      aria-label={unit ? `${title}, ${unit.other}` : title}
      sx={{
        display: horizontal ? "block" : "flex",
        gap: 1,
        m: 0,
        p: 0,
        listStyle: "none",
      }}
    >
      {data.map((d) => (
        <Bar
          key={d.label}
          label={horizontal ? d.label : (d.short ?? d.label)}
          value={d.value}
          share={`${(d.value / max) * 100}%`}
        />
      ))}
    </Box>
  );
}
