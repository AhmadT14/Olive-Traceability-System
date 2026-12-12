import { FormControl, FormHelperText, FormLabel } from "@mui/material";

// A label above its control, with the error or the hint below it.
export default function Labeled({
  id,
  label,
  required = false,
  hint,
  error,
  children,
  sx,
}) {
  return (
    <FormControl
      fullWidth
      error={Boolean(error)}
      sx={{ gap: 0.75, minWidth: 0, ...sx }}
    >
      <FormLabel htmlFor={id} id={`${id}-label`}>
        {label}
        {required && " *"}
      </FormLabel>
      {children}
      {(error || hint) && (
        <FormHelperText id={`${id}-help`} sx={{ mt: 0 }}>
          {error || hint}
        </FormHelperText>
      )}
    </FormControl>
  );
}
