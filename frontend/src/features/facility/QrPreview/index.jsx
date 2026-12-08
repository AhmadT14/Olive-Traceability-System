import { t } from "../../../i18n";
import { Box, Typography } from "@mui/material";
import { QRCodeSVG } from "qrcode.react";
import Button from "../../../components/Button";
import { labelPath, traceUrl } from "../flow";

// A QR of the public page, with a link to the printable label.
export default function QrPreview({
  role,
  batchId,
  hint = t("facility.list.qrHint"),
}) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 2.5,
        mt: 1,
      }}
    >
      {/* Black on white in dark mode too, or phones cannot read it. */}
      <Box sx={{ p: 1, borderRadius: "10px", bgcolor: "#fff", lineHeight: 0 }}>
        <QRCodeSVG
          value={traceUrl(batchId)}
          size={148}
          marginSize={1}
          title={t("facility.list.qrTitle")}
        />
      </Box>
      <Box sx={{ flex: "1 1 14rem" }}>
        <Typography variant="body2" sx={{ mb: 1.5, color: "text.secondary" }}>
          {hint}
        </Typography>
        <Button
          variant="secondary"
          size="small"
          to={labelPath(role, batchId)}
          target="_blank"
          rel="noreferrer"
        >
          {t("facility.list.printLabel")}
        </Button>
      </Box>
    </Box>
  );
}
