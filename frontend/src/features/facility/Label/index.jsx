import { t } from "../../../i18n";
import { Box } from "@mui/material";
import { useParams, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import Brand from "../../../components/Brand";
import Button from "../../../components/Button";
import { srOnly } from "../../../lib/srOnly";
import { FONT_MONO } from "../../../theme/fonts";
import { inboxPath, traceUrl } from "../flow";

// Black on white, whatever the color mode: this goes on paper.
function OneLabel({ batchId }) {
  const url = traceUrl(batchId);
  return (
    <Box
      component="article"
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 1.75,
        width: 340,
        maxWidth: "100%",
        p: 3,
        border: "1px solid #22251c",
        borderRadius: "12px",
        bgcolor: "#fff",
        color: "#22251c",
        textAlign: "center",
        breakInside: "avoid",
      }}
    >
      <Brand to={null} height={64} ink />
      <QRCodeSVG
        value={url}
        size={220}
        marginSize={2}
        title={t("facility.label.scan")}
      />
      <Box sx={{ fontSize: 14 }}>{t("facility.label.scan")}</Box>
      <Box sx={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 500 }}>
        {batchId}
      </Box>
      <Box sx={{ fontSize: 12, overflowWrap: "anywhere" }}>{url}</Box>
    </Box>
  );
}

// A print view outside the app shell: one batch from the path, or several
// from ?id=A&id=B (the retailer's inventory).
export default function Label({ role }) {
  const { batchId } = useParams();
  const [params] = useSearchParams();
  const ids = batchId
    ? [batchId]
    : params.getAll("id").filter(Boolean).slice(0, 100);
  const back = role === "retailer" ? "/retailer/inventory" : inboxPath(role);

  return (
    <Box
      component="main"
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 3,
        minHeight: "100vh",
        px: 2,
        py: 4,
        "@media print": { minHeight: 0, p: 0, bgcolor: "#fff" },
      }}
    >
      <Box
        sx={{ display: "flex", gap: 1, "@media print": { display: "none" } }}
      >
        <Button variant="secondary" to={back}>
          {t("facility.label.back")}
        </Button>
        <Button onClick={() => window.print()} disabled={ids.length === 0}>
          {t("facility.label.print")}
        </Button>
      </Box>
      <h1 style={srOnly}>{t("facility.label.title")}</h1>
      {ids.length === 0 && <p>{t("facility.label.none")}</p>}
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: 2.5,
        }}
      >
        {ids.map((id) => (
          <OneLabel key={id} batchId={id} />
        ))}
      </Box>
    </Box>
  );
}
