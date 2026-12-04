import { fieldLabel } from "../../forms/fields";
import { formatDay } from "../../utils/format";
import { TEXT } from "./strings";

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
  { key: RESERVE_KEY, text: TEXT.pending.reserve, path: reservePath },
  { key: RELEASE_KEY, text: TEXT.pending.release, path: releasePath },
  {
    key: CLAIM_KEY,
    text: TEXT.pending.claim,
    path: claimPath,
  },
  {
    key: DELIVER_KEY,
    text: TEXT.pending.handover,
    path: deliverPath,
  },
];

// Olives until the batch leaves the farm, oil after that.
export function productOf(stage) {
  return stage === "Farm" ? "olive" : "oil";
}

export function productLabel(stage) {
  return TEXT.product[productOf(stage)];
}

export function partyName(party) {
  return (party && party.name) || TEXT.unknownFacility;
}

const snake = (key) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

// The job board's outgoingDetails (camelCase) as [{ key, label, value }],
// without empty values. Quantities are kilograms of olives at the farm and
// litres of oil after it.
export function outgoingRows(details, stage) {
  if (!details) return [];
  const unit = productOf(stage) === "olive" ? "kg" : "L";
  return Object.entries(details)
    .filter(([, value]) => value !== null && value !== "")
    .map(([key, value]) => {
      const name = snake(key);
      let text = String(value);
      if (name.includes("quantity")) text = `${value} ${unit}`;
      else if (name.endsWith("_date")) text = formatDay(value);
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
