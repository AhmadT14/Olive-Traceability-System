function isNumeric(type) {
  return type === "number" || type === "integer";
}

function clean(value) {
  return typeof value === "string" ? value.trim() : value;
}

// Builds the record sent to both prepare and save. Empty values are dropped
// and number fields are sent as numbers. `values.attachments` (from
// AttachmentsField) is added as [{ name, sha256 }] when it has files; an
// empty list is left out, so the record hashes as before attachments.
export function buildRecord(fields, values) {
  const record = {};
  for (const field of fields) {
    const value = clean(values[field.name]);
    if (value === "" || value === undefined || value === null) continue;
    record[field.name] = isNumeric(field.type) ? Number(value) : value;
  }
  const files = values.attachments || [];
  if (files.length) {
    record.attachments = files.map(({ name, sha256 }) => ({ name, sha256 }));
  }
  return record;
}

// Returns { fieldName: message } for values the form should not send.
export function validateRecord(fields, values) {
  const errors = {};
  for (const field of fields) {
    const value = clean(values[field.name]);
    const empty = value === "" || value === undefined || value === null;
    if (empty) {
      if (field.required) errors[field.name] = "This field is required.";
      continue;
    }
    if (isNumeric(field.type)) {
      const n = Number(value);
      if (Number.isNaN(n)) errors[field.name] = "Enter a number.";
      else if (field.positive && n <= 0) {
        errors[field.name] = "Enter a number greater than 0.";
      } else if (n < 0) errors[field.name] = "Enter zero or more.";
      else if (field.type === "integer" && !Number.isInteger(n)) {
        errors[field.name] = "Enter a whole number.";
      }
    }
  }
  // API.md: a delay above 0 minutes needs its reason and place.
  if (
    fields.some((f) => f.name === "delay_minutes") &&
    Number(clean(values.delay_minutes)) > 0
  ) {
    if (!clean(values.delay_reason)) {
      errors.delay_reason = "Choose the reason for the delay.";
    }
    if (!clean(values.delay_location)) {
      errors.delay_location = "Enter where the delay happened.";
    }
  }
  return errors;
}
