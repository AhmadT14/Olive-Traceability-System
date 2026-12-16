import { t } from "../../i18n";
import { useState } from "react";
import { Box, FormHelperText, Typography } from "@mui/material";
import {
  ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  readableError,
  uploadAttachment,
} from "../../api";
import FileDrop from "../../components/FileDrop";
import FileRow from "../../components/FileRow";

// Picks files, uploads each one (POST /attachments) and keeps the list as
// [{ name, sha256, size }] through onChange. `onBusy(true)` while uploading,
// so the form can wait before it signs. `types` are the accepted MIME types
// and `texts` the i18n group of its texts (the record attachments by
// default; the profile's quality certificates take PDFs only).
export default function AttachmentsField({
  value = [],
  onChange,
  onBusy = () => {},
  disabled = false,
  id = "attachments",
  types = ATTACHMENT_TYPES,
  texts = "attachments",
}) {
  const [uploading, setUploading] = useState("");
  const [errors, setErrors] = useState([]);

  async function add(picked) {
    const problems = [];
    let list = value;
    setErrors([]);
    onBusy(true);
    for (const file of picked) {
      if (list.length >= MAX_ATTACHMENTS) {
        problems.push(t(`${texts}.tooMany`));
        break;
      }
      if (!types.includes(file.type)) {
        problems.push(t(`${texts}.badType`, { name: file.name }));
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        problems.push(t(`${texts}.tooBig`, { name: file.name }));
        continue;
      }
      setUploading(file.name);
      try {
        const stored = await uploadAttachment(file);
        if (list.some((f) => f.sha256 === stored.sha256)) {
          problems.push(t(`${texts}.twice`, { name: file.name }));
          continue;
        }
        list = [
          ...list,
          { name: file.name, sha256: stored.sha256, size: stored.size },
        ];
        onChange(list);
      } catch (err) {
        problems.push(`${file.name}: ${readableError(err).message}`);
      }
    }
    setUploading("");
    setErrors(problems);
    onBusy(false);
  }

  const locked = disabled || Boolean(uploading);
  // A locked form without files has nothing to show here.
  if (disabled && value.length === 0) return null;
  return (
    <Box
      role="group"
      aria-label={t(`${texts}.label`)}
      sx={{ gridColumn: "1 / -1" }}
    >
      <Typography sx={{ mb: 0.75, fontSize: 14, fontWeight: 600 }}>
        {t(`${texts}.label`)}
      </Typography>
      {value.map((f) => (
        <FileRow
          key={f.sha256}
          file={f}
          onRemove={
            disabled
              ? undefined
              : () => onChange(value.filter((x) => x.sha256 !== f.sha256))
          }
          locked={locked}
        />
      ))}
      {!disabled && value.length < MAX_ATTACHMENTS && (
        <FileDrop
          id={id}
          text={
            uploading
              ? t(`${texts}.uploading`, { name: uploading })
              : t(`${texts}.drop`)
          }
          button={t(`${texts}.add`)}
          accept={types.join(",")}
          multiple
          disabled={locked}
          onFiles={add}
        />
      )}
      <FormHelperText>{t(`${texts}.hint`)}</FormHelperText>
      {errors.map((e) => (
        <FormHelperText key={e} error role="alert">
          {e}
        </FormHelperText>
      ))}
    </Box>
  );
}
