import { t } from "../../i18n";
import Badge from "../Badge";

// Overall statuses and per event statuses from GET /batches/:id/verify.
const TONE = {
  verified: "success",
  mismatch: "danger",
  incomplete: "warning",
  hash_mismatch: "danger",
  metadata_mismatch: "danger",
  event_not_found_on_chain: "danger",
  unverifiable: "neutral",
};

export default function IntegrityBadge({ status }) {
  const info = TONE[status]
    ? { label: t(`integrityBadge.${status}`), tone: TONE[status] }
    : { label: status, tone: "neutral" };
  return (
    <Badge tone={info.tone} dot>
      {info.label}
    </Badge>
  );
}
