import { Box, Paper, Typography } from "@mui/material";
import { fieldUnit, unitLabel } from "../../forms/fields";
import { useTexts } from "../../i18n/useTexts";

const NO_UNITS = {};

// The `warnings` of GET /batches/:id/verify: quantities that differ along one
// leg of the journey. They never change the integrity status, so they have
// their own box. The texts follow the page's language; `text` and `units`
// replace them.
export default function QuantityWarnings({ warnings, text, units = NO_UNITS }) {
  const texts = useTexts();
  if (!warnings || warnings.length === 0) return null;
  const words = text || texts("quantities");
  return (
    <Paper
      component="section"
      sx={{
        px: 2.25,
        py: 2,
        borderRadius: "14px",
        bgcolor: "ui.warningBg",
        color: "ui.warningInk",
      }}
    >
      <Typography variant="h2">{words.title}</Typography>
      <Typography variant="body2">{words.intro}</Typography>
      <Box
        component="ul"
        sx={{
          display: "grid",
          gap: 1.5,
          m: 0,
          mt: 1.5,
          p: 0,
          listStyle: "none",
        }}
      >
        {warnings.map(({ leg, check, earlier, later }) => {
          const unit = fieldUnit(earlier.detailsType, earlier.field);
          // Values come as "1200.00"; Number drops the empty decimals.
          const show = (n) =>
            `${Number(n)} ${units[unit] || unitLabel(unit)}`.trim();
          const difference = Number(later.value) - Number(earlier.value);
          const [earlierLabel, laterLabel] = words.values[check] || ["", ""];
          const rows = [
            [earlierLabel, show(earlier.value)],
            [laterLabel, show(later.value)],
            [
              difference < 0 ? words.less : words.more,
              show(Math.abs(difference).toFixed(2)),
            ],
          ];
          return (
            <li key={`${later.txHash}-${check}`}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {words.legs[leg] || leg}
              </Typography>
              <Box
                component="dl"
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "4px 24px",
                  m: 0,
                }}
              >
                {rows.map(([label, value], i) => (
                  <div key={i}>
                    <Box component="dt" sx={{ fontSize: 13 }}>
                      {label}
                    </Box>
                    <Box component="dd" sx={{ m: 0, fontWeight: 600 }}>
                      <bdi>{value}</bdi>
                    </Box>
                  </div>
                ))}
              </Box>
            </li>
          );
        })}
      </Box>
    </Paper>
  );
}
