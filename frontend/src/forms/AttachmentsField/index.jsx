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

const T = {
  label: "Attachments",
  hint: "PDF, PNG, JPEG or WebP, up to 5 MB each and 10 files. Each file's fingerprint is saved with this step, so a later change to the file shows up as a mismatch.",
  drop: "Drop a lab report, certificate or photo here",
  add: "Choose file",
  uploading: (name) => `Uploading ${name}`,
  tooBig: (name) => `${name} is larger than 5 MB.`,
  badType: (name) => `${name} is not a PDF, PNG, JPEG or WebP file.`,
  tooMany: "A record can have up to 10 files.",
  twice: (name) => `${name} is already attached.`,
};

// Picks files, uploads each one (POST /attachments) and keeps the list as
// [{ name, sha256, size }] through onChange. `onBusy(true)` while uploading,
// so the form can wait before it signs.
export default function AttachmentsField({
  value = [],
  onChange,
  onBusy = () => {},
  disabled = false,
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
        problems.push(T.tooMany);
        break;
      }
      if (!ATTACHMENT_TYPES.includes(file.type)) {
        problems.push(T.badType(file.name));
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        problems.push(T.tooBig(file.name));
        continue;
      }
      setUploading(file.name);
      try {
        const stored = await uploadAttachment(file);
        if (list.some((f) => f.sha256 === stored.sha256)) {
          problems.push(T.twice(file.name));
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
    <Box role="group" aria-label={T.label} sx={{ gridColumn: "1 / -1" }}>
      <Typography sx={{ mb: 0.75, fontSize: 14, fontWeight: 600 }}>
        {T.label}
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
          id="attachments"
          text={uploading ? T.uploading(uploading) : T.drop}
          button={T.add}
          accept={ATTACHMENT_TYPES.join(",")}
          multiple
          disabled={locked}
          onFiles={add}
        />
      )}
      <FormHelperText>{T.hint}</FormHelperText>
      {errors.map((e) => (
        <FormHelperText key={e} error role="alert">
          {e}
        </FormHelperText>
      ))}
    </Box>
  );
}
