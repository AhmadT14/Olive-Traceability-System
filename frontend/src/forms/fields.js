import { t } from "../i18n";

// Record fields per form, in API.md order. `name` is the exact snake_case key
// sent to prepare and save. Types: text, textarea, date, number, integer,
// select (with `options`). `hint` is shown under the input.
// Units follow the team decision: olives in kg, oil in litres.

// The label is read when shown (i18n/locales `fields.<name>`), so it follows
// the language.
const field = (name, type, extra = {}) => ({
  name,
  type,
  ...extra,
  get label() {
    return t(`fields.${name}`);
  },
});
const text = (name) => field(name, "text");
const area = (name) => field(name, "textarea");
const date = (name) => field(name, "date");
const qty = (name, unit) => field(name, "number", { unit });
const notes = area("notes");

// API.md: delay_reason is one of these. The three delay fields are optional
// and enter the hash only when one is set, so a delivery without them hashes
// as before.
export const DELAY_REASONS = ["checkpoint", "road_closure", "other"].map(
  (value) => ({
    value,
    get label() {
      return t(`choices.${value}`);
    },
  }),
);
const DELAY = [
  Object.defineProperty(
    field("delay_minutes", "integer", { unit: "min" }),
    "hint",
    {
      enumerable: true,
      get: () => t("record.delayHint"),
    },
  ),
  field("delay_reason", "select", { options: DELAY_REASONS }),
  text("delay_location"),
];

export const RECORD_FIELDS = {
  farm: [
    field("harvest_date", "date", { notFuture: true }),
    field("location", "location"),
    text("olive_type"),
    qty("quantity", "kg"),
    text("cultivation_method"),
    text("irrigation_method"),
    area("fertilizer_details"),
    area("pesticide_details"),
    text("harvesting_method"),
    area("quality_details"),
    area("farm_notes"),
  ],
  transport_pickup_olive: [
    text("truck_details"),
    qty("quantity_picked_up", "kg"),
    area("loading_details"),
    area("transport_conditions"),
    text("pickup_condition"),
    text("olive_condition"),
    notes,
  ],
  transport_pickup_oil: [
    text("truck_details"),
    qty("quantity_picked_up", "L"),
    area("loading_details"),
    area("transport_conditions"),
    text("oil_condition"),
    text("packaging_condition"),
    notes,
  ],
  transport_delivery_olive: [
    qty("quantity_delivered", "kg"),
    area("unloading_details"),
    area("transport_conditions"),
    text("olive_condition"),
    ...DELAY,
    notes,
  ],
  transport_delivery_oil: [
    qty("quantity_delivered", "L"),
    area("unloading_details"),
    area("transport_conditions"),
    text("oil_condition"),
    text("packaging_condition"),
    ...DELAY,
    notes,
  ],
  mill_receipt: [
    text("arrival_condition"),
    qty("quantity_received", "kg"),
    text("olive_quality"),
    text("storage_condition"),
    notes,
  ],
  mill_outgoing: [
    field("pressing_date", "date", { notFuture: true }),
    text("extraction_method"),
    qty("output_quantity", "L"),
    text("oil_quality"),
    area("packaging_details"),
    text("qr_code_reference"),
    notes,
  ],
  storage_receipt: [
    qty("quantity_received", "L"),
    date("storage_start_date"),
    field("expected_duration", "integer", { unit: "days" }),
    area("conditions"),
    text("product_condition"),
    notes,
  ],
  storage_outgoing: [
    qty("quantity_released", "L"),
    date("storage_end_date"),
    text("product_condition"),
    text("packaging_condition"),
    area("loading_details"),
    notes,
  ],
  exporter_receipt: [
    qty("quantity_received", "L"),
    area("shipment_arrival_details"),
    area("received_product_details"),
    text("product_condition"),
    notes,
  ],
  exporter_outgoing: [
    qty("quantity_shipped", "L"),
    area("shipment_details"),
    text("product_condition"),
    text("packaging_condition"),
    notes,
  ],
  importer_receipt: [
    qty("quantity_received", "L"),
    area("shipment_arrival_details"),
    area("received_product_details"),
    text("product_condition"),
    notes,
  ],
  importer_outgoing: [
    qty("quantity_shipped", "L"),
    area("shipment_details"),
    text("product_condition"),
    text("packaging_condition"),
    notes,
  ],
  retailer_receipt: [
    qty("quantity_received", "L"),
    area("final_receipt_details"),
    text("product_condition"),
    notes,
  ],
};

// API.md (backend update of 2026-11-28): every record field is required and
// must not be blank, except these. Quantities and expected_duration must be
// greater than 0 (`positive`). The delay rule is in forms/record.js.
const OPTIONAL = new Set([
  "notes",
  "farm_notes",
  "delay_minutes",
  "delay_reason",
  "delay_location",
]);
for (const field of Object.values(RECORD_FIELDS).flat()) {
  field.required = !OPTIONAL.has(field.name);
  field.wide = field.name === "notes" || field.name === "farm_notes";
  if (field.type === "number" || field.name === "expected_duration") {
    field.positive = true;
  }
}

// A unit ("kg", "L", "min", "days") as shown on the page.
export const unitLabel = (unit) => (unit ? t(`units.${unit}`) : "");

// Label for a stored field name, used when showing saved record details.
export function fieldLabel(name) {
  const words = name.replace(/_/g, " ");
  return t(`fields.${name}`, {
    defaultValue: words[0].toUpperCase() + words.slice(1),
  });
}

// Stored details types (history `details.type`) and their form in RECORD_FIELDS.
const DETAILS_FORM = {
  farm: "farm",
  transporter_olive_pickup: "transport_pickup_olive",
  transporter_oil_pickup: "transport_pickup_oil",
  transporter_olive_delivery: "transport_delivery_olive",
  transporter_oil_delivery: "transport_delivery_oil",
  mill_intake: "mill_receipt",
  mill_outgoing: "mill_outgoing",
  storage_intake: "storage_receipt",
  storage_outgoing: "storage_outgoing",
  exporter_intake: "exporter_receipt",
  exporter_outgoing: "exporter_outgoing",
  importer_intake: "importer_receipt",
  importer_outgoing: "importer_outgoing",
  retailer_intake: "retailer_receipt",
};

// The unit of one saved value ("kg", "L"), or "" when it has none. `type` is
// the details type of the record.
export function fieldUnit(type, name) {
  const fields = RECORD_FIELDS[DETAILS_FORM[type]] || [];
  const field = fields.find((f) => f.name === name);
  return (field && field.unit) || "";
}

// Saved record values as [{ name, label, value }] in form order, with the
// unit added to quantities. Unknown fields come last. `labels` and `units`
// replace the English words when the page is in another language, and
// `choices` the option labels of select fields.
function showValue(field, value, units, choices) {
  if (field.unit)
    return `${value} ${units[field.unit] || unitLabel(field.unit)}`;
  if (field.options) {
    const option = field.options.find((o) => o.value === value);
    return choices[value] || (option ? option.label : String(value));
  }
  return String(value);
}

export function describeRecord(
  type,
  values,
  { labels = {}, units = {}, choices = {} } = {},
) {
  const fields = RECORD_FIELDS[DETAILS_FORM[type]] || [];
  const known = fields
    .filter((f) => values[f.name] !== undefined && values[f.name] !== "")
    .map((f) => ({
      name: f.name,
      label: labels[f.name] || f.label,
      value: showValue(f, values[f.name], units, choices),
    }));
  // `attachments` is a list of files, shown by components/AttachmentList.
  const extra = Object.keys(values)
    .filter((name) => name !== "attachments")
    .filter((name) => !fields.some((f) => f.name === name))
    .map((name) => ({
      name,
      label: labels[name] || fieldLabel(name),
      value: String(values[name]),
    }));
  return [...known, ...extra];
}
