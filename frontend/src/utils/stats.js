import { dateLocale } from "../i18n";
// Chart data for the Overview pages, from the server totals (GET
// /me/stats/*, /admin/stats/*): [{ label, short, value }] in display order.

// One entry per month for the last `months` months, oldest first, empty
// months included. `short` is the month without the year, for the axis.
// `byMonth` is a list of entries with `month` ("YYYY-MM", UTC);
// `valueOf(entry)` is added to that month. Months the server left out stay
// at 0.
export function monthly(byMonth, valueOf, { months = 6 } = {}) {
  const now = new Date();
  const buckets = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString(dateLocale(), {
        month: "short",
        year: "numeric",
      }),
      short: d.toLocaleDateString(dateLocale(), { month: "short" }),
      value: 0,
    });
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const entry of byMonth || []) {
    const bucket = byKey.get(entry.month);
    if (bucket) bucket.value += Number(valueOf(entry)) || 0;
  }
  return buckets.map(({ label, short, value }) => ({ label, short, value }));
}
