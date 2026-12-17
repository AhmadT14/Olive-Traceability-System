import { InputAdornment, OutlinedInput } from "@mui/material";
import { FONT_MONO } from "../../theme/fonts";
import Labeled from "./Labeled";

// A text, date, number or textarea field. onChange gets the new text.
export default function TextInput({
  id,
  label,
  required,
  hint,
  error,
  value,
  onChange,
  type = "text",
  unit,
  mono = false,
  readOnly = false,
  inputProps,
  sx,
  ...rest
}) {
  const area = type === "textarea";
  return (
    <Labeled
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}
      sx={sx}
    >
      <OutlinedInput
        id={id}
        value={value ?? ""}
        onChange={onChange && ((event) => onChange(event.target.value))}
        type={area ? undefined : type}
        multiline={area}
        minRows={area ? 3 : undefined}
        readOnly={readOnly}
        error={Boolean(error)}
        endAdornment={
          unit && <InputAdornment position="end">{unit}</InputAdornment>
        }
        inputProps={{
          "aria-describedby": error || hint ? `${id}-help` : undefined,
          "aria-required": required || undefined,
          // Codes and wallets read left to right, also on an Arabic page.
          ...(mono && { dir: "ltr" }),
          ...inputProps,
        }}
        sx={{
          ...(mono && { fontFamily: FONT_MONO, fontWeight: 500 }),
          ...(readOnly && { bgcolor: "ui.sidebar" }),
        }}
        {...rest}
      />
    </Labeled>
  );
}
