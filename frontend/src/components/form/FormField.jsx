import { useController } from "react-hook-form";
import { unitLabel } from "../../forms/fields";
import { isNumeric } from "../../forms/schema";
import { t } from "../../i18n";
import LocationField from "../../forms/LocationField";
import SelectInput from "./SelectInput";
import TextInput from "./TextInput";

// One React Hook Form field from its description: { name, label, type, unit,
// required, options, hint, wide }. `wide` (and every "notes" field) takes the
// whole row of a FormGrid.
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
  if (field.type === "location") return <LocationField {...common} />;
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
      inputProps={
        numeric
          ? { min: 0, step: field.type === "integer" ? 1 : "any" }
          : undefined
      }
      {...common}
    />
  );
}
