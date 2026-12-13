import { keccak256, toUtf8Bytes } from "ethers";
import { HASH_FIELDS, OPTIONAL_HASH_FIELDS } from "./fields.js";

const DECIMAL_FIELDS = new Set([
  "quantity",
  "quantity_received",
  "quantity_shipped",
  "quantity_released",
  "quantity_picked_up",
  "quantity_delivered",
  "output_quantity",
]);

// Formats a numeric value with two decimals, or returns the trimmed text.
function normalizeDecimal(value) {
  const trimmed = String(value).trim();
  if (trimmed === "") return "";
  const num = Number(trimmed);

  return Number.isFinite(num) ? num.toFixed(2) : trimmed;
}

// Normalizes a field value to the string form used in hashing.
export function normalizeValue(field, value) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (DECIMAL_FIELDS.has(field)) return normalizeDecimal(value);
  return String(value).trim();
}

// Turns attachments into sorted [sha256, name] pairs.
function canonicalAttachments(attachments) {
  if (attachments === null || attachments === undefined) return [];
  if (!Array.isArray(attachments)) return [["", String(attachments)]];
  return attachments
    .map((item) => [
      String(item?.sha256 ?? "").toLowerCase(),
      String(item?.name ?? "").trim(),
    ])
    .sort((a, b) => {
      if (a[0] !== b[0]) return a[0] < b[0] ? -1 : 1;
      if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
      return 0;
    });
}

// Builds the ordered list of normalized values hashed for a stage.
export function canonicalValues(stageKey, record) {
  const fields = HASH_FIELDS[stageKey];
  if (!fields) {
    throw new Error(`hashing: no field list defined for stage "${stageKey}"`);
  }
  const values = fields.map((field) => normalizeValue(field, record[field]));
  for (const group of OPTIONAL_HASH_FIELDS[stageKey] ?? []) {
    const optional = group.map((field) => normalizeValue(field, record[field]));
    if (optional.some((value) => value !== "")) values.push(...optional);
  }
  const attachments = canonicalAttachments(record.attachments);
  return attachments.length === 0 ? values : [...values, attachments];
}

// Computes the keccak256 hash of a record's canonical values.
export function computeRecordHash(stageKey, record) {
  const values = canonicalValues(stageKey, record);
  return keccak256(toUtf8Bytes(JSON.stringify(values)));
}
