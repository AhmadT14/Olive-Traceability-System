import { useState } from "react";
import { Box, Checkbox, FormControlLabel } from "@mui/material";
import { useFormContext } from "react-hook-form";
import { FormField, FormGrid } from "../../components/form";

// The optional delay of a delivery: a checkbox opens its three fields, and
// clearing it empties them, so nothing of them is sent.
export default function DelayFields({ fields, disabled }) {
  const { control, getValues, setValue, clearErrors } = useFormContext();
  const [open, setOpen] = useState(() =>
    fields.some((f) => Boolean(getValues(f.name))),
  );

  function toggle(event) {
    const on = event.target.checked;
    setOpen(on);
    if (on) return;
    fields.forEach((f) => setValue(f.name, ""));
    clearErrors(fields.map((f) => f.name));
  }

  return (
    <Box
      sx={{
        gridColumn: "1 / -1",
        px: 2,
        py: 1,
        border: 1,
        borderColor: open ? "warning.main" : "ui.control",
        borderRadius: "10px",
        bgcolor: open ? "ui.warningBg" : undefined,
      }}
    >
      <FormControlLabel
        control={
          <Checkbox checked={open} onChange={toggle} disabled={disabled} />
        }
        label="The trip was delayed (checkpoint, road closure or other)"
      />
      {open && (
        <Box sx={{ pb: 1.5 }}>
          <FormGrid min={200}>
            {fields.map((field) => (
              <FormField
                key={field.name}
                control={control}
                field={{ ...field, required: true }}
                disabled={disabled}
              />
            ))}
          </FormGrid>
        </Box>
      )}
    </Box>
  );
}
