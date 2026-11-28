import { useState } from "react";
import {
  ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  readableError,
  uploadAttachment,
} from "../../api";
import "./style.css";

const T = {
  label: "Attached files",
  hint: "Certificates, lab reports or photos. PDF, PNG, JPEG or WebP, up to 5 MB each and 10 files. They are uploaded at once and become part of the signed record.",
  add: "Attach files",
  uploading: (name) => `Uploading ${name}`,
  remove: "Remove",
  tooBig: (name) => `${name} is larger than 5 MB.`,
  badType: (name) => `${name} is not a PDF, PNG, JPEG or WebP file.`,
  tooMany: "A record can have up to 10 files.",
  twice: (name) => `${name} is already attached.`,
};

function size(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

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

  async function add(event) {
    const picked = [...event.target.files];
    event.target.value = "";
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

  function remove(sha256) {
    onChange(value.filter((f) => f.sha256 !== sha256));
  }

  const locked = disabled || Boolean(uploading);
  return (
    <div className="field attachments">
      <span className="field__label" id="attachments-label">
        {T.label}
      </span>
      {value.length > 0 && (
        <ul className="attachments__list" aria-labelledby="attachments-label">
          {value.map((f) => (
            <li key={f.sha256} className="attachments__item">
              <span className="attachments__name">{f.name}</span>
              <span className="attachments__size">{size(f.size)}</span>
              {!disabled && (
                <button
                  type="button"
                  className="attachments__remove"
                  onClick={() => remove(f.sha256)}
                  disabled={locked}
                >
                  {T.remove}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && value.length < MAX_ATTACHMENTS && (
        <label className={`attachments__add${locked ? " is-disabled" : ""}`}>
          {uploading ? T.uploading(uploading) : T.add}
          <input
            type="file"
            multiple
            accept={ATTACHMENT_TYPES.join(",")}
            onChange={add}
            disabled={locked}
          />
        </label>
      )}
      <p className="field__hint">{T.hint}</p>
      {errors.map((e) => (
        <p key={e} className="field__error">
          {e}
        </p>
      ))}
    </div>
  );
}
