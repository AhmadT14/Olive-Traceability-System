import { Box, Typography } from "@mui/material";
import { Controller } from "react-hook-form";
import { FormField, FormGrid } from "../../components/form";
import AttachmentsField from "../AttachmentsField";
import { detailFields, hasCertificates, PROFILE_BASE } from "../profileFields";

const PDF = ["application/pdf"];

// The fields of a participant profile: the five shared ones, then the details
// of `roles`, each with its hint (forms/profileFields.js). `labels` are by
// field name; `text` is { details, detailsFirst }. The map point of the
// location is kept in the latitude and longitude values. A role with quality
// certificates also attaches their PDFs (`certificateFiles`), under the
// names; `onBusy(true)` while one uploads.
export default function ProfileInputs({
  control,
  roles,
  disabled,
  idPrefix = "",
  labels = {},
  text,
  onBusy,
}) {
  const details = detailFields(roles);
  const render = (field) => (
    <FormField
      key={field.name}
      control={control}
      field={{
        ...field,
        ...(field.name === "location" && {
          coords: ["latitude", "longitude"],
        }),
        label: labels[field.name] || field.label,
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
            <FormGrid>
              {details.map(render)}
              {hasCertificates(roles) && (
                <Controller
                  control={control}
                  name="certificateFiles"
                  render={({ field }) => (
                    <AttachmentsField
                      id={`${idPrefix}certificateFiles`}
                      value={field.value || []}
                      onChange={field.onChange}
                      onBusy={onBusy}
                      disabled={disabled}
                      types={PDF}
                      texts="certificateFiles"
                    />
                  )}
                />
              )}
            </FormGrid>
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
