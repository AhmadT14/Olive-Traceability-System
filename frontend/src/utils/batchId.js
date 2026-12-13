import { USE_MOCKS } from "../api/config";

// Batch IDs are made by the app: three letters from the farm location, the
// harvest year and a random part, for example NAB-2026-7K3Q.

// No 0, O, 1 or I, so the code is easy to read off a label.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const FALLBACK_PREFIX = "OLV";

export function randomSuffix(length = 4) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

function prefixOf(location) {
  const letters = String(location || "")
    .replace(/[^A-Za-z]/g, "")
    .toUpperCase();
  return letters.length >= 3 ? letters.slice(0, 3) : FALLBACK_PREFIX;
}

function yearOf(harvestDate) {
  const match = /^(\d{4})-/.exec(harvestDate || "");
  return match ? match[1] : String(new Date().getFullYear());
}

// Arabic (٠-٩) and Persian (۰-۹) digits as 0-9.
const latinDigits = (text) =>
  text.replace(/[٠-٩۰-۹]/g, (digit) => digit.charCodeAt(0) & 15);

// What people type between the parts, and the invisible direction marks that
// come along when a code is copied from an Arabic text.
const SEPARATORS = /[\s\p{Pd}\p{Cf}_]+/gu;
const PARTS = /^([A-Z]{3})(\d{4})([A-Z0-9]{4})$/;

// A batch ID as typed or scanned, in the form batches use: "nab 2026 7k3q"
// and "NAB-٢٠٢٦-7K3Q" both become "NAB-2026-7K3Q". Any other text only gets
// capital letters and no spaces around it.
export function normalizeBatchId(value) {
  const text = latinDigits(String(value || ""))
    .trim()
    .toUpperCase();
  const parts = PARTS.exec(text.replace(SEPARATORS, ""));
  return parts ? parts.slice(1).join("-") : text;
}

// True for the form every batch ID has (API.md). The mock batches have names
// of their own, so any text passes there.
export const isBatchId = (id) =>
  USE_MOCKS || /^[A-Z]{3}-\d{4}-[A-HJ-NP-Z2-9]{4}$/.test(id);

export function makeBatchId({ location, harvestDate, suffix }) {
  return `${prefixOf(location)}-${yearOf(harvestDate)}-${suffix}`;
}
