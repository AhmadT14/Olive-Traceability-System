import { t } from "../../i18n";
import { useEffect, useState } from "react";
import { Box, Checkbox, FormControlLabel } from "@mui/material";
import { useFormContext, useWatch } from "react-hook-form";
import { FormField, FormGrid } from "../../components/form";
import { delayPart } from "../record";

// The optional delay of a delivery: a checkbox opens its fields, and clearing
// it empties them, so nothing of them is sent. The reason picks what else is
// asked: the checkpoint for "checkpoint", the place (with the map) otherwise.
// Fields that do not fit the reason are not sent (buildRecord).
export default function DelayFields({ fields, disabled }) {
  const { control, getValues, setValue, clearErrors } = useFormContext();
  const reason = useWatch({ control, name: "delay_reason" });
  const shown = fields.filter((f) => delayPart(f.name, reason));

  // A new reason empties the fields it hides, so no hidden value (such as a
  // checkpoint "other" and its text) is checked or sent.
  useEffect(() => {
    const hidden = fields
      .map((f) => f.name)
      .filter((name) => !delayPart(name, reason) && getValues(name));
    hidden.forEach((name) => setValue(name, ""));
    if (hidden.length) clearErrors(hidden);
  }, [reason, fields, getValues, setValue, clearErrors]);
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
        label={t("record.delayed")}
      />
      {open && (
        <Box sx={{ pb: 1.5 }}>
          <FormGrid min={200}>
            {shown.map((field) => (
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
