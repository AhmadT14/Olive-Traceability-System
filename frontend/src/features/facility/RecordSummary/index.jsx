import { t } from "../../../i18n";
import { Typography } from "@mui/material";
import { describeRecord } from "../../../forms/fields";
import AttachmentList from "../../../components/AttachmentList";
import Card from "../../../components/Card";
import KvList from "../../../components/KvList";

// The saved details of one history event, or a short note when the step has
// no saved details. `first` is a KvList row above them.
export default function RecordSummary({ title, event, first }) {
  const details = event && event.details;
  const rows = details ? describeRecord(details.type, details.values) : [];
  const files = details && details.values.attachments;
  return (
    <Card title={title}>
      <KvList rows={[first, ...rows]} />
      {rows.length === 0 && !files && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("facility.records.none")}
        </Typography>
      )}
      <AttachmentList files={files} />
    </Card>
  );
}
