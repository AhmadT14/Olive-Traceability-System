import { useState } from "react";
import {
  MAX_ATTACHMENT_BYTES,
  readableError,
  uploadAttachment,
} from "../../api";
import FileDrop from "../../components/FileDrop";
import FileRow from "../../components/FileRow";
import { Labeled } from "../../components/form";
import { useTexts } from "../../i18n/useTexts";

const PDF = "application/pdf";
// The PDF licence certificate. Uploads the file at once (POST /attachments)
// and gives { name, sha256 } through onChange, or null when removed.
// `onBusy(true)` while uploading, so the form can wait. The texts follow the
// page's language; `text` replaces them.
export default function CertificateField({
  id,
  label,
  required,
  value,
  error,
  onChange,
  onBusy = () => {},
  disabled = false,
  text,
}) {
  const texts = useTexts();
  const T = text || texts("certificate");
  const [uploading, setUploading] = useState("");
  const [problem, setProblem] = useState("");

  async function pick([file]) {
    setProblem("");
    if (file.type !== PDF) return setProblem(T.badType);
    if (file.size > MAX_ATTACHMENT_BYTES) return setProblem(T.tooBig);
    setUploading(file.name);
    onBusy(true);
    try {
      const stored = await uploadAttachment(file);
      onChange({ name: file.name, sha256: stored.sha256 });
    } catch (err) {
      setProblem(err.status === 415 ? T.notPdf : readableError(err).message);
    } finally {
      setUploading("");
      onBusy(false);
    }
  }

  const locked = disabled || Boolean(uploading);
  return (
    <Labeled
      id={id}
      label={label}
      required={required}
      hint={T.hint}
      error={problem || error}
      sx={{ mt: 2 }}
    >
      {value && (
        <FileRow
          file={value}
          onRemove={() => onChange(null)}
          locked={locked}
          removeText={T.remove}
        />
      )}
      <FileDrop
        id={id}
        text={uploading ? T.uploading.replace("{{name}}", uploading) : T.drop}
        button={T.add}
        accept={PDF}
        disabled={locked}
        onFiles={pick}
      />
    </Labeled>
  );
}
