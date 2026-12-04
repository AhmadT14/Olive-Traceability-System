import { useState } from "react";
import {
  MAX_ATTACHMENT_BYTES,
  readableError,
  uploadAttachment,
} from "../../api";
import FileLink from "../../components/FileLink";
import "../AttachmentsField/style.css";

const PDF = "application/pdf";
const T = {
  hint: "One PDF file, up to 5 MB.",
  add: "Choose a PDF",
  replace: "Choose another PDF",
  uploading: (name) => `Uploading ${name}`,
  remove: "Remove",
  badType: "Choose a PDF file.",
  notPdf: "This file is not a real PDF. Choose another one.",
  tooBig: "The file is larger than 5 MB.",
};

// The PDF licence certificate. Uploads the file at once (POST /attachments)
// and gives { name, sha256 } through onChange, or null when removed.
// `onBusy(true)` while uploading, so the form can wait.
export default function CertificateField({
  id,
  label,
  value,
  error,
  onChange,
  onBusy = () => {},
  disabled = false,
}) {
  const [uploading, setUploading] = useState("");
  const [problem, setProblem] = useState("");

  async function pick(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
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
  const shown = problem || error;
  return (
    <div className={`field${shown ? " field--error" : ""}`}>
      <span className="field__label" id={`${id}-label`}>
        {label}
      </span>
      {value && (
        <div className="attachments__item">
          <FileLink file={value} />
          <button
            type="button"
            className="attachments__remove"
            onClick={() => onChange(null)}
            disabled={locked}
          >
            {T.remove}
          </button>
        </div>
      )}
      <label className={`attachments__add${locked ? " is-disabled" : ""}`}>
        {uploading ? T.uploading(uploading) : value ? T.replace : T.add}
        <input
          id={id}
          type="file"
          accept={PDF}
          aria-describedby={`${id}-label`}
          onChange={pick}
          disabled={locked}
        />
      </label>
      {shown ? (
        <p className="field__error" role="alert">
          {shown}
        </p>
      ) : (
        <p className="field__hint">{T.hint}</p>
      )}
    </div>
  );
}
