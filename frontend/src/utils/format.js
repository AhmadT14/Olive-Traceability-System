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
export function formatDay(value, locale) {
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
  return date.toLocaleString(undefined, {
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
  return date.toLocaleString();
}
