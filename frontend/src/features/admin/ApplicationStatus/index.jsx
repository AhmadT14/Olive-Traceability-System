import { t } from "../../../i18n";
import Badge from "../../../components/Badge";

const TONES = { pending: "warning", approved: "success", rejected: "neutral" };

export default function ApplicationStatus({ status }) {
  return (
    <Badge tone={TONES[status]} dot>
      {t(`applications.admin.statuses.${status}`) || status}
    </Badge>
  );
}
