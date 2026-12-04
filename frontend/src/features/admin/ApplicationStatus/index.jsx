import Badge from "../../../components/Badge";
import { TEXT } from "../../signup/strings";

const TONES = { pending: "warning", approved: "success", rejected: "neutral" };

export default function ApplicationStatus({ status }) {
  return (
    <Badge tone={TONES[status]} dot>
      {TEXT.admin.statuses[status] || status}
    </Badge>
  );
}
