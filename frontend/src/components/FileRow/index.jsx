import { t } from "../../i18n";
import { Box, Button, Typography } from "@mui/material";
import { shortSha } from "../../utils/format";
import FileLink from "../FileLink";

function size(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// One file that was picked: its link, size, fingerprint and a Remove button.
export default function FileRow({
  file,
  onRemove,
  locked,
  removeText = t("app.remove"),
}) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "4px 14px",
        mb: 1,
        px: 1.75,
        py: 1.25,
        border: 1,
        borderColor: "ui.border",
        borderRadius: "10px",
        fontSize: 14,
        fontWeight: 600,
        overflowWrap: "anywhere",
      }}
    >
      <FileLink file={file} />
      {file.size && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {size(file.size)}
        </Typography>
      )}
      <Typography
        variant="mono"
        dir="ltr"
        sx={{ fontSize: 12, color: "ui.faintText" }}
      >
        SHA-256 {shortSha(file.sha256)}
      </Typography>
      {onRemove && (
        <Button
          size="small"
          color="error"
          onClick={onRemove}
          disabled={locked}
          sx={{ ml: "auto", py: 0 }}
        >
          {removeText}
        </Button>
      )}
    </Box>
  );
}
