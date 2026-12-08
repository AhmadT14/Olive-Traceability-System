import { t } from "../../../i18n";
import { Typography } from "@mui/material";
import Card from "../../../components/Card";
import CardGrid from "../../../components/CardGrid";
import KvList from "../../../components/KvList";
import { formatDay } from "../../../utils/format";
import { outgoingRows, partyName, productLabel } from "../jobs";

// The job and the sender's outgoing record, side by side.
export default function JobSummary({ job }) {
  const rows = outgoingRows(job.outgoingDetails, job.stage);
  return (
    <CardGrid>
      <Card title={t("transporter.job.title")}>
        <KvList
          rows={[
            {
              label: t("transporter.job.product"),
              value: productLabel(job.stage),
            },
            { label: t("transporter.job.from"), value: partyName(job.source) },
            {
              label: t("transporter.job.to"),
              value: partyName(job.destination),
            },
            job.createdAt && {
              label: t("transporter.job.listed"),
              value: formatDay(job.createdAt),
            },
          ]}
        />
      </Card>
      <Card title={t("transporter.job.senderNotes")}>
        {rows.length > 0 ? (
          <KvList rows={rows} />
        ) : (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("transporter.job.noSenderNotes")}
          </Typography>
        )}
      </Card>
    </CardGrid>
  );
}
