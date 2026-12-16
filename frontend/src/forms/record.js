import { t } from "../i18n";
import { fieldsSchema, isNumeric, schemaErrors } from "./schema";

function clean(value) {
  return typeof value === "string" ? value.trim() : value;
}

const CHECKPOINT_FIELDS = ["delay_location", "delay_location_other"];
const PLACE_FIELDS = ["delay_place", "delay_latitude", "delay_longitude"];

// API.md delivery records: the checkpoint goes only with the reason
// "checkpoint", the place fields only with another reason.
export function delayPart(name, reason) {
  if (CHECKPOINT_FIELDS.includes(name)) return reason === "checkpoint";
  if (PLACE_FIELDS.includes(name))
    return Boolean(reason) && reason !== "checkpoint";
  return true;
}

// Builds the record sent to both prepare and save. Empty values are dropped
// and number fields are sent as numbers. `values.attachments` (from
// AttachmentsField) is added as [{ name, sha256 }] when it has files; an
// empty list is left out, so the record hashes as before attachments.
// An "other" text goes only with "other" picked (API.md "Categories"), and the
// map point as two numbers. A delay sends its checkpoint or its place, never
// both (delayPart).
export function buildRecord(fields, values) {
  const record = {};
  for (const field of fields) {
    const value = clean(values[field.name]);
    if (value === "" || value === undefined || value === null) continue;
    if (field.otherOf && values[field.otherOf] !== "other") continue;
    if (!delayPart(field.name, values.delay_reason)) continue;
    const number = isNumeric(field.type) || field.type === "coordinate";
    record[field.name] = number ? Number(value) : value;
  }
  const files = values.attachments || [];
  if (files.length) {
    record.attachments = files.map(({ name, sha256 }) => ({ name, sha256 }));
  }
  return record;
}

// The Zod schema of one record form (a RECORD_FIELDS list).
export function recordSchema(fields) {
  const others = fields.filter((f) => f.otherOf);
  const delay = fields.some((f) => f.name === "delay_minutes");
  return fieldsSchema(fields).superRefine((values, ctx) => {
    // API.md "Categories": "other" needs its text, unless the delay reason
    // hides that field (a checkpoint "other" after the reason changed).
    for (const f of others) {
      if (!delayPart(f.name, values.delay_reason)) continue;
      if (values[f.otherOf] === "other" && !String(values[f.name] ?? "").trim())
        ctx.addIssue({
          code: "custom",
          path: [f.name],
          message: t("record.needOther"),
        });
    }
    if (!delay) return;
    // A reason or a place with no minutes (or 0) would be saved but never
    // counted as a delay (stats, admin delays, /trace), so ask for them.
    const described = ["delay_reason", "delay_location", "delay_place"].some(
      (name) => String(values[name] ?? "").trim(),
    );
    if (described && !(Number(values.delay_minutes) > 0)) {
      ctx.addIssue({
        code: "custom",
        path: ["delay_minutes"],
        message: t("record.needDelayMinutes"),
      });
      return;
    }
    // API.md: a delay above 0 minutes needs its reason and place.
    if (!(Number(values.delay_minutes) > 0)) return;
    const need = (name, message) => {
      if (!values[name])
        ctx.addIssue({ code: "custom", path: [name], message });
    };
    need("delay_reason", t("record.needDelayReason"));
    if (values.delay_reason === "checkpoint")
      need("delay_location", t("record.needDelayLocation"));
    else if (values.delay_reason && !String(values.delay_place ?? "").trim())
      need("delay_place", t("record.needDelayPlace"));
  });
}

// { fieldName: message } for values the API would refuse. Used by the mocks.
export function validateRecord(fields, values) {
  return schemaErrors(recordSchema(fields), values);
}
