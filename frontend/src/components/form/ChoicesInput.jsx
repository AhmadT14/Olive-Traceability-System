import { Box, Checkbox, FormControlLabel } from "@mui/material";
import Labeled from "./Labeled";

// Several choices as checkboxes. `value` is an array of the picked values,
// in the order of `options`.
export default function ChoicesInput({
  id,
  label,
  required,
  hint,
  error,
  value,
  onChange,
  options,
  disabled,
  sx,
}) {
  const picked = Array.isArray(value) ? value : [];
  const toggle = (code) =>
    onChange(
      options
        .map((o) => o.value)
        .filter((v) => (v === code ? !picked.includes(v) : picked.includes(v))),
    );
  return (
    <Labeled
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}
      sx={sx}
    >
      <Box
        role="group"
        aria-labelledby={`${id}-label`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-help` : undefined}
        sx={{ display: "flex", flexWrap: "wrap", columnGap: 2 }}
      >
        {options.map((o, index) => (
          <FormControlLabel
            key={o.value}
            label={o.label}
            control={
              <Checkbox
                id={index === 0 ? id : undefined}
                inputProps={{ "aria-invalid": error ? true : undefined }}
                checked={picked.includes(o.value)}
                onChange={() => toggle(o.value)}
                disabled={disabled}
              />
            }
          />
        ))}
      </Box>
    </Labeled>
  );
}
