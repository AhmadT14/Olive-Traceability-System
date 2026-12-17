import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import AttachmentList from "../../../components/AttachmentList";
import Badge from "../../../components/Badge";
import { describeRecord } from "../../../forms/fields";
import { useTexts } from "../../../i18n/useTexts";
import { CHECK_TONES } from "../tones";

// One saved record (a history event) with its check result.
export default function RecordBlock({ event, integrity, files }) {
  const { t } = useTranslation();
  const texts = useTexts();
  const tx = event.txHash.toLowerCase();
  const status = integrity.get(tx);
  const rows = event.details
    ? describeRecord(event.details.type, event.details.values || {}, {
        labels: texts("fields"),
        units: texts("units"),
        choices: texts("choices"),
      })
    : [];

  return (
    <Box sx={{ pt: 1.5, borderTop: 1, borderColor: "ui.divider" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          mb: 1,
        }}
      >
        <Typography
          component="h4"
          variant="overline"
          sx={{ letterSpacing: "0.08em", color: "text.secondary" }}
        >
          {t(`trace.recordNames.${event.name}`)}
        </Typography>
        {event.details && status && (
          <Badge tone={CHECK_TONES[status]}>
            {t(`integrity.status.${status}`)}
          </Badge>
        )}
      </Box>
      {!event.details && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("trace.noDetails")}
        </Typography>
      )}
      <Box
        component="dl"
        sx={{ display: "grid", gap: 0.75, m: 0, fontSize: 14 }}
      >
        {rows.map((row) => (
          <Box
            key={row.name}
            sx={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 45%) minmax(0, 1fr)",
              gap: 1.5,
            }}
          >
            <Box component="dt" sx={{ color: "text.secondary" }}>
              {row.label}
            </Box>
            <Box component="dd" sx={{ m: 0, overflowWrap: "anywhere" }}>
              <bdi>{row.value}</bdi>
            </Box>
          </Box>
        ))}
      </Box>
      {event.details && (
        <AttachmentList
          files={(event.details.values || {}).attachments}
          checks={files.get(tx)}
          text={texts("files")}
        />
      )}
    </Box>
  );
}
