import { t } from "../../i18n";
import { categoryText } from "../../forms/categories";

// The backend lowers the reason and says "unspecified" when it is missing.
// `other` is the text written for "other", when the caller has it.
export function reasonLabel(reason, other) {
  const key = String(reason || "").toLowerCase();
  if (!key || key === "unspecified") return t("admin.delays.notGiven");
  return categoryText("delay_reason", key, other);
}

// Where a delay happened: the checkpoint (a code from GET /categories, or
// text saved before them, with the text written for "other"), or for any
// other reason the place in words.
export const placeLabel = (checkpoint, place, checkpointOther) =>
  checkpoint
    ? categoryText("delay_location", checkpoint, checkpointOther)
    : place || "";

// Chart data from the `byReason` list of GET /admin/stats/delays.
export const reasonCounts = (byReason) =>
  byReason.map((r) => ({ label: reasonLabel(r.reason), value: r.count }));
