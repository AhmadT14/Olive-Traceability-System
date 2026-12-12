import { Box, Typography } from "@mui/material";
import { FormField, FormGrid } from "../../components/form";
import { detailFields, PROFILE_BASE } from "../profileFields";

// The fields of a participant profile: the five shared ones, then the details
// of `roles`. `labels` and `hints` are by field name; `text` is { details,
// detailsFirst }. `point` keeps the map point of the location in the
// latitude and longitude values (only PATCH /me/profile takes them).
export default function ProfileInputs({
  control,
  roles,
  disabled,
  idPrefix = "",
  point = false,
  labels = {},
  hints = {},
  text,
}) {
  const details = detailFields(roles);
  const render = (field) => (
    <FormField
      key={field.name}
      control={control}
      field={{
        ...field,
        ...(point &&
          field.name === "location" && {
            coords: ["latitude", "longitude"],
          }),
        label: labels[field.name] || field.label,
        hint: hints[field.name] || field.hint,
      }}
      disabled={disabled}
      idPrefix={idPrefix}
    />
  );
  return (
    <>
      <FormGrid>{PROFILE_BASE.map(render)}</FormGrid>
      {(details.length > 0 || text.detailsFirst) && (
        <Box
          component="section"
          sx={{ mt: 2.5, pt: 2, borderTop: 1, borderColor: "ui.divider" }}
        >
          <Typography variant="h3" sx={{ mb: 1.5 }}>
            {text.details}
          </Typography>
          {details.length > 0 ? (
            <FormGrid>{details.map(render)}</FormGrid>
          ) : (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {text.detailsFirst}
            </Typography>
          )}
        </Box>
      )}
    </>
  );
}
