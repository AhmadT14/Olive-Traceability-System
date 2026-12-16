import { t } from "../../i18n";
import { categoryLabel } from "../../forms/categories";

// The backend lowers the reason and says "unspecified" when it is missing.
export function reasonLabel(reason) {
  const key = String(reason || "").toLowerCase();
  if (!key || key === "unspecified") return t("admin.delays.notGiven");
  return categoryLabel("delay_reason", key);
}

// Where a delay happened: the checkpoint (a code from GET /categories, or
// text saved before them), or for any other reason the place in words.
export const placeLabel = (checkpoint, place) =>
  checkpoint ? categoryLabel("delay_location", checkpoint) : place || "";

// Chart data from the `byReason` list of GET /admin/stats/delays.
export const reasonCounts = (byReason) =>
  byReason.map((r) => ({ label: reasonLabel(r.reason), value: r.count }));
