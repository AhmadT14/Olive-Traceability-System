import { Box, ButtonBase } from "@mui/material";

// One choice out of a few: [{ value, label, count }].
export default function FilterChips({ options, value, onChange, label }) {
  return (
    <Box
      role="group"
      aria-label={label}
      sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <ButtonBase
            key={o.value}
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            sx={{
              px: 1.5,
              py: 0.625,
              border: 1,
              borderColor: on ? "text.primary" : "ui.control",
              borderRadius: 999,
              bgcolor: on ? "text.primary" : "background.paper",
              color: on ? "background.paper" : "text.primary",
              fontFamily: "inherit",
              fontSize: 13,
              fontWeight: 600,
              "&:hover": { borderColor: "primary.main" },
            }}
          >
            {o.label}
            {o.count !== undefined && ` ${o.count}`}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
