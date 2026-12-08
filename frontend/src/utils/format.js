import i18n, { dateLocale } from "../i18n";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export function shortAddress(address) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// A file's SHA-256, for showing.
export const shortSha = (sha) =>
  `${String(sha).slice(0, 4)}...${String(sha).slice(-4)}`;

export function isZeroAddress(address) {
  return !address || address.toLowerCase() === ZERO_ADDRESS;
}

// Date only, in the reader's own locale unless one is given, for example
// "Oct 5, 2026".
export function formatDay(value, locale = dateLocale()) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Day and time without seconds, for deadlines, for example "Nov 29, 14:05".
export function formatDeadline(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(dateLocale(), {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// True once an ISO deadline has passed.
export function isPast(value) {
  return Boolean(value) && new Date(value).getTime() <= Date.now();
}

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  // Same style as formatDay, with the time: "Dec 8, 2026, 01:50".
  return date.toLocaleString(dateLocale(), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// A delay in minutes as "45 min" or "1 h 10 min", in the page's language.
export function formatMinutes(minutes) {
  const n = Math.round(minutes);
  if (n < 60) return i18n.t("admin.delays.minutes", { n });
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m
    ? i18n.t("admin.delays.hoursMinutes", { h, m })
    : i18n.t("admin.delays.hours", { h });
}
