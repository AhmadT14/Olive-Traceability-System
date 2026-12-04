// Record fields per form, in API.md order. `name` is the exact snake_case key
// sent to prepare and save. Types: text, textarea, date, number, integer,
// select (with `options`). `hint` is shown under the input.
// Units follow the team decision: olives in kg, oil in litres.

const text = (name, label) => ({ name, label, type: "text" });
const area = (name, label) => ({ name, label, type: "textarea" });
const date = (name, label) => ({ name, label, type: "date" });
const qty = (name, label, unit) => ({ name, label, type: "number", unit });
const notes = area("notes", "Notes");

// API.md: delay_reason is one of these. The three delay fields are optional
// and enter the hash only when one is set, so a delivery without them hashes
// as before.
export const DELAY_REASONS = [
  { value: "checkpoint", label: "Checkpoint" },
  { value: "road_closure", label: "Road closure" },
  { value: "other", label: "Other" },
];
const DELAY = [
  {
    name: "delay_minutes",
    label: "Delay",
    type: "integer",
    unit: "min",
    hint: "Leave the delay fields empty if the trip had no delay. With a delay, the reason and the place are needed too.",
  },
  {
    name: "delay_reason",
    label: "Delay reason",
    type: "select",
    options: DELAY_REASONS,
  },
  text("delay_location", "Delay location"),
];

export const RECORD_FIELDS = {
  farm: [
    date("harvest_date", "Harvest date"),
    text("location", "Farm location"),
    text("olive_type", "Olive variety"),
    qty("quantity", "Quantity of olives", "kg"),
    text("cultivation_method", "Cultivation method"),
    text("irrigation_method", "Irrigation method"),
    area("fertilizer_details", "Fertilizer details"),
    area("pesticide_details", "Pesticide details"),
    text("harvesting_method", "Harvesting method"),
    area("quality_details", "Quality details"),
    area("farm_notes", "Farm notes"),
  ],
  transport_pickup_olive: [
    text("truck_details", "Truck details"),
    qty("quantity_picked_up", "Quantity picked up", "kg"),
    area("loading_details", "Loading details"),
    area("transport_conditions", "Transport conditions"),
    text("pickup_condition", "Pickup condition"),
    text("olive_condition", "Olive condition"),
    notes,
  ],
  transport_pickup_oil: [
    text("truck_details", "Truck details"),
    qty("quantity_picked_up", "Quantity picked up", "L"),
    area("loading_details", "Loading details"),
    area("transport_conditions", "Transport conditions"),
    text("oil_condition", "Oil condition"),
    text("packaging_condition", "Packaging condition"),
    notes,
  ],
  transport_delivery_olive: [
    qty("quantity_delivered", "Quantity delivered", "kg"),
    area("unloading_details", "Unloading details"),
    area("transport_conditions", "Transport conditions"),
    text("olive_condition", "Olive condition"),
    ...DELAY,
    notes,
  ],
  transport_delivery_oil: [
    qty("quantity_delivered", "Quantity delivered", "L"),
    area("unloading_details", "Unloading details"),
    area("transport_conditions", "Transport conditions"),
    text("oil_condition", "Oil condition"),
    text("packaging_condition", "Packaging condition"),
    ...DELAY,
    notes,
  ],
  mill_receipt: [
    text("arrival_condition", "Arrival condition"),
    qty("quantity_received", "Quantity received", "kg"),
    text("olive_quality", "Olive quality"),
    text("storage_condition", "Storage condition"),
    notes,
  ],
  mill_outgoing: [
    date("pressing_date", "Pressing date"),
    text("extraction_method", "Extraction method"),
    qty("output_quantity", "Oil produced", "L"),
    text("oil_quality", "Oil quality"),
    area("packaging_details", "Packaging details"),
    text("qr_code_reference", "QR code reference"),
    notes,
  ],
  storage_receipt: [
    qty("quantity_received", "Quantity received", "L"),
    date("storage_start_date", "Storage start date"),
    {
      name: "expected_duration",
      label: "Expected duration",
      type: "integer",
      unit: "days",
    },
    area("conditions", "Storage conditions"),
    text("product_condition", "Product condition"),
    notes,
  ],
  storage_outgoing: [
    qty("quantity_released", "Quantity released", "L"),
    date("storage_end_date", "Storage end date"),
    text("product_condition", "Product condition"),
    text("packaging_condition", "Packaging condition"),
    area("loading_details", "Loading details"),
    notes,
  ],
  exporter_receipt: [
    qty("quantity_received", "Quantity received", "L"),
    area("shipment_arrival_details", "Shipment arrival details"),
    area("received_product_details", "Received product details"),
    text("product_condition", "Product condition"),
    notes,
  ],
  exporter_outgoing: [
    qty("quantity_shipped", "Quantity shipped", "L"),
    area("shipment_details", "Shipment details"),
    text("product_condition", "Product condition"),
    text("packaging_condition", "Packaging condition"),
    notes,
  ],
  importer_receipt: [
    qty("quantity_received", "Quantity received", "L"),
    area("shipment_arrival_details", "Shipment arrival details"),
    area("received_product_details", "Received product details"),
    text("product_condition", "Product condition"),
    notes,
  ],
  importer_outgoing: [
    qty("quantity_shipped", "Quantity shipped", "L"),
    area("shipment_details", "Shipment details"),
    text("product_condition", "Product condition"),
    text("packaging_condition", "Packaging condition"),
    notes,
  ],
  retailer_receipt: [
    qty("quantity_received", "Quantity received", "L"),
    area("final_receipt_details", "Final receipt details"),
    text("product_condition", "Product condition"),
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

const LABELS = Object.fromEntries(
  Object.values(RECORD_FIELDS)
    .flat()
    .map((f) => [f.name, f.label]),
);

// Label for a stored field name, used when showing saved record details.
export function fieldLabel(name) {
  if (LABELS[name]) return LABELS[name];
  const words = name.replace(/_/g, " ");
  return words[0].toUpperCase() + words.slice(1);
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
  if (field.unit) return `${value} ${units[field.unit] || field.unit}`;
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
