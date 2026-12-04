import { Box, Typography } from "@mui/material";
import Badge from "../Badge";
import FileLink from "../FileLink";
import { shortSha } from "../../utils/format";

const ENGLISH = {
  title: "Attached file",
  missingFile: "not available",
  status: { verified: "Matches", mismatch: "Changed", missing: "Missing" },
};
const TONE = { verified: "success", mismatch: "danger", missing: "warning" };

// The files of one record ({ name, sha256 } from `details.values.attachments`)
// as download links. `checks` maps sha256 to the /verify status of the file;
// `text` replaces the English words.
export default function AttachmentList({ files, checks, text = ENGLISH }) {
  if (!Array.isArray(files) || files.length === 0) return null;
  return (
    <Box
      component="ul"
      sx={{ display: "grid", gap: 1, m: 0, mt: 1.5, p: 0, listStyle: "none" }}
    >
      {files.map((f) => {
        const sha = String(f.sha256).toLowerCase();
        const status = checks && checks.get(sha);
        return (
          <Box
            component="li"
            key={sha}
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "2px 10px",
              px: 1.5,
              py: 1.25,
              borderRadius: "10px",
              bgcolor: "background.default",
              fontSize: 13,
              overflowWrap: "anywhere",
            }}
          >
            <span>
              <Box component="span" sx={{ color: "text.secondary" }}>
                {text.title}:{" "}
              </Box>
              <FileLink file={f} missing={text.missingFile} />
            </span>
            {status && (
              <Badge tone={TONE[status] || "neutral"}>
                {text.status[status] || status}
              </Badge>
            )}
            <Typography
              variant="mono"
              dir="ltr"
              sx={{ width: "100%", fontSize: 11, color: "ui.faintText" }}
            >
              SHA-256 {shortSha(sha)}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
