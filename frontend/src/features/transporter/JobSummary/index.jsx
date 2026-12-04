import { Typography } from "@mui/material";
import Card from "../../../components/Card";
import CardGrid from "../../../components/CardGrid";
import KvList from "../../../components/KvList";
import { formatDay } from "../../../utils/format";
import { outgoingRows, partyName, productLabel } from "../jobs";
import { TEXT } from "../strings";

const T = TEXT.job;

// The job and the sender's outgoing record, side by side.
export default function JobSummary({ job }) {
  const rows = outgoingRows(job.outgoingDetails, job.stage);
  return (
    <CardGrid>
      <Card title={T.title}>
        <KvList
          rows={[
            { label: T.product, value: productLabel(job.stage) },
            { label: T.from, value: partyName(job.source) },
            { label: T.to, value: partyName(job.destination) },
            job.createdAt && {
              label: T.listed,
              value: formatDay(job.createdAt),
            },
          ]}
        />
      </Card>
      <Card title={T.senderNotes}>
        {rows.length > 0 ? (
          <KvList rows={rows} />
        ) : (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {T.noSenderNotes}
          </Typography>
        )}
      </Card>
    </CardGrid>
  );
}
