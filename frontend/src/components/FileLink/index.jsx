import { attachmentUrl } from "../../api";

// Download link of one stored file ({ name, sha256 }). `missing` is shown
// after the name when the file is not there (mock mode after a reload).
export default function FileLink({ file, missing = "not available" }) {
  const url = attachmentUrl(String(file.sha256).toLowerCase());
  if (!url) {
    return (
      <span>
        <bdi>{file.name}</bdi> ({missing})
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" download={file.name}>
      <bdi>{file.name}</bdi>
    </a>
  );
}
