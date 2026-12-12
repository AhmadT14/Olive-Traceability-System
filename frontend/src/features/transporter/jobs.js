import { t } from "../../i18n";
import { categoryLabel, categoryOptions } from "../../forms/categories";
import { fieldLabel, unitLabel } from "../../forms/fields";
import { formatDay } from "../../utils/format";

// useTxFlow keys. One pending save per action, like the farmer form, so a
// claim or delivery whose details failed to save must be retried first.
export const RESERVE_KEY = "transporter-reserve";
export const RELEASE_KEY = "transporter-release";
export const CLAIM_KEY = "transporter-claim";
export const DELIVER_KEY = "transporter-handover";

const enc = encodeURIComponent;

export const reservePath = (id) => `/transporter/jobs/${enc(id)}/reserve`;
export const releasePath = (id) => `/transporter/active/${enc(id)}/release`;
export const deliverPath = (id) => `/transporter/active/${enc(id)}/deliver`;
export const claimPath = (id) => `/transporter/jobs/${enc(id)}/claim`;

// For PendingNotice: where to retry each kind of save.
export const PENDING_KINDS = [
  {
    key: RESERVE_KEY,
    text: (batchId) => t("transporter.pending.reserve", { batchId }),
    path: reservePath,
  },
  {
    key: RELEASE_KEY,
    text: (batchId) => t("transporter.pending.release", { batchId }),
    path: releasePath,
  },
  {
    key: CLAIM_KEY,
    text: (batchId) => t("transporter.pending.claim", { batchId }),
    path: claimPath,
  },
  {
    key: DELIVER_KEY,
    text: (batchId) => t("transporter.pending.handover", { batchId }),
    path: deliverPath,
  },
];

// Olives until the batch leaves the farm, oil after that.
export function productOf(stage) {
  return stage === "Farm" ? "olive" : "oil";
}

export function productLabel(stage) {
  return t(`transporter.product.${productOf(stage)}`);
}

const hasRole = (party, role) =>
  (party?.roles || [party?.role]).some((r) => String(r).toUpperCase() === role);

// A finished job's batch has moved on, so its stage no longer tells the
// product. Olives only ever go from a farmer to a mill.
export function jobProductLabel(job) {
  const olives =
    job.stage === "Farm" ||
    (hasRole(job.source, "FARMER") && hasRole(job.destination, "MILL"));
  return t(`transporter.product.${olives ? "olive" : "oil"}`);
}

export function partyName(party) {
  return (party && party.name) || t("transporter.unknownFacility");
}

const snake = (key) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

// The job board's outgoingDetails (camelCase) as [{ key, label, value }],
// without empty values. Quantities are kilograms of olives at the farm and
// litres of oil after it.
export function outgoingRows(details, stage) {
  if (!details) return [];
  const unit = unitLabel(productOf(stage) === "olive" ? "kg" : "L");
  return Object.entries(details)
    .filter(([, value]) => value !== null && value !== "")
    .map(([key, value]) => {
      const name = snake(key);
      let text = String(value);
      if (name.includes("quantity")) text = `${value} ${unit}`;
      else if (name.endsWith("_date")) text = formatDay(value);
      else if (categoryOptions(name).length) text = categoryLabel(name, value);
      return { key, label: fieldLabel(name), value: text };
    });
}

// Pickup or delivery form for the stage the batch is leaving.
export function pickupForm(stage) {
  return `transport_pickup_${productOf(stage)}`;
}

export function deliveryForm(stage) {
  return `transport_delivery_${productOf(stage)}`;
}
