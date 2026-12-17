import { Box } from "@mui/material";
import { useController } from "react-hook-form";
import { categoryOptions } from "../../forms/categories";
import { unitLabel } from "../../forms/fields";
import { isNumeric } from "../../forms/schema";
import { t } from "../../i18n";
import LocationField from "../../forms/LocationField";
import ChoicesInput from "./ChoicesInput";
import SelectInput from "./SelectInput";
import TextInput from "./TextInput";

// The text for "other", under its select in the same block, so picking
// "other" moves no other field. It has its own hooks, so it can come and go.
function OtherText({ control, name, label, hint, id, disabled }) {
  const { field: bound, fieldState } = useController({ control, name });
  return (
    <TextInput
      id={id}
      label={label}
      hint={hint}
      required
      error={fieldState.error && fieldState.error.message}
      value={bound.value}
      onChange={bound.onChange}
      onBlur={bound.onBlur}
      inputRef={bound.ref}
      name={name}
      disabled={disabled}
      sx={{ mt: 1.5 }}
    />
  );
}

// One React Hook Form field from its description: { name, label, type, unit,
// required, options, hint, wide, category, otherOf, hidden }. A category
// takes its options from GET /categories; its "other" text (`other`, with
// `otherLabel`) shows under it while "other" is picked, and the field of that
// text in the list (`otherOf`) shows nothing itself. `wide` (and every
// "notes" field) takes the whole row of a FormGrid.
export default function FormField({
  control,
  field,
  disabled = false,
  idPrefix = "",
  ...rest
}) {
  const { field: bound, fieldState } = useController({
    control,
    name: field.name,
  });
  if (field.hidden || field.otherOf) return null;
  const withOther = field.other && [bound.value].flat().includes("other");
  const common = {
    id: `${idPrefix}${field.name}`,
    label: field.label,
    required: field.required,
    hint: field.hint,
    error: fieldState.error && fieldState.error.message,
    value: bound.value,
    onChange: bound.onChange,
    onBlur: bound.onBlur,
    inputRef: bound.ref,
    name: field.name,
    disabled,
    sx: field.wide ? { gridColumn: "1 / -1" } : undefined,
    ...rest,
  };
  if (field.type === "location") {
    return <LocationField {...common} field={field} control={control} />;
  }
  if (field.type === "category" || field.type === "choices") {
    const { sx, ...input } = common;
    return (
      <Box sx={{ minWidth: 0, ...sx }}>
        {field.type === "category" ? (
          <SelectInput
            options={categoryOptions(field.category)}
            placeholder={t("app.choose")}
            {...input}
          />
        ) : (
          <ChoicesInput options={categoryOptions(field.category)} {...input} />
        )}
        {withOther && (
          <OtherText
            control={control}
            name={field.other}
            label={field.otherLabel}
            hint={field.otherHint}
            id={`${idPrefix}${field.other}`}
            disabled={disabled}
          />
        )}
      </Box>
    );
  }
  if (field.type === "select") {
    return (
      <SelectInput
        options={field.options}
        placeholder={field.placeholder ?? t("app.choose")}
        {...common}
      />
    );
  }
  const numeric = isNumeric(field.type);
  return (
    <TextInput
      type={numeric ? "number" : field.type}
      unit={unitLabel(field.unit)}
      mono={field.mono}
      inputProps={
        numeric
          ? { min: 0, step: field.type === "integer" ? 1 : "any" }
          : undefined
      }
      {...common}
    />
  );
}
