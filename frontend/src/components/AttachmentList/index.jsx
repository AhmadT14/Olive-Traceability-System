import { attachmentUrl } from "../../api";
import Badge from "../Badge";
import "./style.css";

const ENGLISH = {
  title: "Attached files",
  missingFile: "not available",
  status: { verified: "Verified", mismatch: "Changed", missing: "Missing" },
};
const TONE = { verified: "success", mismatch: "danger", missing: "warning" };

// The files of one record ({ name, sha256 } from `details.values.attachments`)
// as download links. `checks` maps sha256 to the /verify status of the file;
// `text` replaces the English words.
export default function AttachmentList({ files, checks, text = ENGLISH }) {
  if (!Array.isArray(files) || files.length === 0) return null;
  return (
    <div className="attachment-list">
      <p className="attachment-list__title">{text.title}</p>
      <ul className="attachment-list__items">
        {files.map((f) => {
          const sha = String(f.sha256).toLowerCase();
          const url = attachmentUrl(sha);
          const status = checks && checks.get(sha);
          return (
            <li key={sha} className="attachment-list__item">
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" download={f.name}>
                  <bdi>{f.name}</bdi>
                </a>
              ) : (
                <span>
                  <bdi>{f.name}</bdi> ({text.missingFile})
                </span>
              )}
              {status && (
                <Badge tone={TONE[status] || "neutral"}>
                  {text.status[status] || status}
                </Badge>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
