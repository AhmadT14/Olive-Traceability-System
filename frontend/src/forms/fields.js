import { t } from "../i18n";
import { formatDay } from "../utils/format";
import { categoryText } from "./categories";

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

// API.md "Categories": a category field takes one code from GET /categories.
// `other` names the free text field that is required when "other" is picked;
// it is shown only then (FormField) and sent only then (buildRecord).
// The label of the "other" text is read when shown, like every label.
const withOtherLabel = (f, other, area) =>
  Object.defineProperty(f, "otherLabel", {
    enumerable: true,
    get: () => t(`${area}.${other}`),
  });

const category = (name, other) => [
  other
    ? withOtherLabel(
        field(name, "category", { category: name, other }),
        other,
        "fields",
      )
    : field(name, "category", { category: name }),
  ...(other ? [field(other, "text", { otherOf: name, max: 255 })] : []),
];

// The farm's place (API.md farm fields): free text in `location`, and the map
// point in `latitude` and `longitude`, filled by the map and not shown as
// inputs.
const FARM_PLACE = [
  field("location", "location", {
    max: 255,
    coords: ["latitude", "longitude"],
  }),
  field("latitude", "coordinate", { hidden: true }),
  field("longitude", "coordinate", { hidden: true }),
];

const DELAY = [
  Object.defineProperty(
    field("delay_minutes", "integer", { unit: "min" }),
    "hint",
    {
      enumerable: true,
      get: () => t("record.delayHint"),
    },
  ),
  ...category("delay_reason", "delay_reason_other"),
  // API.md: the checkpoint only with the reason "checkpoint"; with any other
  // reason the place in words, with an optional map point.
  ...category("delay_location", "delay_location_other"),
  field("delay_place", "location", {
    max: 255,
    coords: ["delay_latitude", "delay_longitude"],
  }),
  field("delay_latitude", "coordinate", { hidden: true }),
  field("delay_longitude", "coordinate", { hidden: true }),
];

export const RECORD_FIELDS = {
  farm: [
    field("harvest_date", "date", { notFuture: true }),
    ...FARM_PLACE,
    ...category("olive_type", "olive_type_other"),
    qty("quantity", "kg"),
    ...category("cultivation_method", "cultivation_method_other"),
    ...category("irrigation_method", "irrigation_method_other"),
    area("fertilizer_details"),
    area("pesticide_details"),
    ...category("harvesting_method", "harvesting_method_other"),
    area("quality_details"),
    area("farm_notes"),
  ],
  transport_pickup_olive: [
    text("truck_details"),
    qty("quantity_picked_up", "kg"),
    area("loading_details"),
    area("transport_conditions"),
    ...category("pickup_condition"),
    ...category("olive_condition"),
    notes,
  ],
  transport_pickup_oil: [
    text("truck_details"),
    qty("quantity_picked_up", "L"),
    area("loading_details"),
    area("transport_conditions"),
    ...category("oil_condition"),
    ...category("packaging_condition"),
    notes,
  ],
  transport_delivery_olive: [
    qty("quantity_delivered", "kg"),
    area("unloading_details"),
    area("transport_conditions"),
    ...category("olive_condition"),
    ...DELAY,
    notes,
  ],
  transport_delivery_oil: [
    qty("quantity_delivered", "L"),
    area("unloading_details"),
    area("transport_conditions"),
    ...category("oil_condition"),
    ...category("packaging_condition"),
    ...DELAY,
    notes,
  ],
  mill_receipt: [
    ...category("arrival_condition"),
    qty("quantity_received", "kg"),
    ...category("olive_quality"),
    ...category("storage_condition"),
    notes,
  ],
  mill_outgoing: [
    field("pressing_date", "date", { notFuture: true }),
    ...category("extraction_method", "extraction_method_other"),
    qty("output_quantity", "L"),
    ...category("oil_quality"),
    ...category("packaging_type", "packaging_type_other"),
    area("packaging_details"),
    // A link: mono and left to right, also on an Arabic page.
    field("qr_code_reference", "text", { mono: true }),
    notes,
  ],
  storage_receipt: [
    qty("quantity_received", "L"),
    date("storage_start_date"),
    field("expected_duration", "integer", { unit: "days" }),
    area("conditions"),
    ...category("product_condition"),
    notes,
  ],
  storage_outgoing: [
    qty("quantity_released", "L"),
    date("storage_end_date"),
    ...category("product_condition"),
    ...category("packaging_condition"),
    area("loading_details"),
    notes,
  ],
  exporter_receipt: [
    qty("quantity_received", "L"),
    area("shipment_arrival_details"),
    area("received_product_details"),
    ...category("product_condition"),
    notes,
  ],
  exporter_outgoing: [
    qty("quantity_shipped", "L"),
    area("shipment_details"),
    ...category("product_condition"),
    ...category("packaging_condition"),
    notes,
  ],
  importer_receipt: [
    qty("quantity_received", "L"),
    area("shipment_arrival_details"),
    area("received_product_details"),
    ...category("product_condition"),
    notes,
  ],
  importer_outgoing: [
    qty("quantity_shipped", "L"),
    area("shipment_details"),
    ...category("product_condition"),
    ...category("packaging_condition"),
    notes,
  ],
  retailer_receipt: [
    qty("quantity_received", "L"),
    area("final_receipt_details"),
    ...category("product_condition"),
    notes,
  ],
};

// API.md (backend update of 2026-11-28): every record field is required and
// must not be blank, except these. Quantities and expected_duration must be
// greater than 0 (`positive`). The delay rule is in forms/record.js.
// The "other" texts are checked in forms/record.js (required only with
// "other").
const OPTIONAL = new Set([
  "notes",
  "farm_notes",
  "delay_minutes",
  "delay_reason",
  "delay_location",
  "delay_place",
  "delay_latitude",
  "delay_longitude",
  "latitude",
  "longitude",
  "packaging_type",
]);
for (const field of Object.values(RECORD_FIELDS).flat()) {
  field.required = !OPTIONAL.has(field.name) && !field.otherOf;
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
// unit added to quantities and category codes shown as their label (the
// "other" text in place of "other"). The map point is one row. Unknown
// fields come last. `labels` and `units` replace the words of the page's
// language when given.
function showValue(field, value, units, values) {
  if (field.unit)
    return `${value} ${units[field.unit] || unitLabel(field.unit)}`;
  if (field.category) {
    return categoryText(
      field.category,
      value,
      field.other && values[field.other],
    );
  }
  // Shown like the dates on the job board ("Nov 10, 2026"); the record keeps
  // its "2026-11-10" form, so the hash does not change.
  if (field.type === "date") return formatDay(value);
  return String(value);
}

const filled = (value) => value !== undefined && value !== null && value !== "";

export function describeRecord(type, values, { labels = {}, units = {} } = {}) {
  const fields = RECORD_FIELDS[DETAILS_FORM[type]] || [];
  const known = fields
    .filter(
      (f) => filled(values[f.name]) && !f.otherOf && f.name !== "longitude",
    )
    .map((f) =>
      f.name === "latitude"
        ? {
            name: "coordinates",
            label: labels.coordinates || t("fields.coordinates"),
            value: `${values.latitude}, ${values.longitude}`,
          }
        : {
            name: f.name,
            label: labels[f.name] || f.label,
            value: showValue(f, values[f.name], units, values),
          },
    );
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
