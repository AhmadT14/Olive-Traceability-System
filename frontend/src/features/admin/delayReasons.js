import { t } from "../../i18n";
import { DELAY_REASONS } from "../../forms/fields";

// The backend lowers the reason and says "unspecified" when it is missing.
export function reasonLabel(reason) {
  const key = String(reason || "").toLowerCase();
  if (!key || key === "unspecified") return t("admin.delays.notGiven");
  const option = DELAY_REASONS.find((o) => o.value === key);
  return option ? option.label : reason;
}

// Chart data from the `byReason` list of GET /admin/stats/delays.
export const reasonCounts = (byReason) =>
  byReason.map((r) => ({ label: reasonLabel(r.reason), value: r.count }));
