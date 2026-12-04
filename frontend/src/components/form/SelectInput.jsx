import { NativeSelect, OutlinedInput } from "@mui/material";
import Labeled from "./Labeled";

// The browser's own select, which works best on phones. `options` is
// [{ value, label }]; `placeholder` adds an empty first choice.
export default function SelectInput({
  id,
  label,
  required,
  hint,
  error,
  value,
  onChange,
  options,
  placeholder,
  inputProps,
  sx,
  ...rest
}) {
  return (
    <Labeled
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}
      sx={sx}
    >
      <NativeSelect
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        input={<OutlinedInput />}
        error={Boolean(error)}
        inputProps={{
          id,
          "aria-describedby": error || hint ? `${id}-help` : undefined,
          "aria-required": required || undefined,
          ...inputProps,
        }}
        {...rest}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>
    </Labeled>
  );
}
