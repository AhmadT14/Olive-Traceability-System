import { z } from "zod";
import { currentMessages } from "./messages";

// Zod schemas from lists of form fields: [{ name, type, required, positive,
// max }]. Form values are strings, as typed; buildRecord and buildProfile
// turn them into what the API takes.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isNumeric = (type) => type === "number" || type === "integer";

// The message for one trimmed value, or null when it is fine.
function problemOf(field, value, m) {
  if (value === "") return field.required ? m.required : null;
  if (isNumeric(field.type)) {
    const n = Number(value);
    if (!Number.isFinite(n)) return m.number;
    if (field.positive && n <= 0) return m.positive;
    if (n < 0) return m.notNegative;
    if (field.type === "integer" && !Number.isInteger(n)) return m.whole;
    // The backend rounds quantities to 2 decimals before hashing.
    if (field.type === "number" && /\.\d{3,}$/.test(value)) return m.decimals;
    return null;
  }
  if (field.type === "date" && field.notFuture && value > today()) {
    return m.future;
  }
  if (field.max && value.length > field.max) {
    return m.tooLong.replace("{{max}}", field.max);
  }
  if (field.type === "email" && !EMAIL.test(value)) return m.email;
  return null;
}

// Today as YYYY-MM-DD in the user's own time zone.
function today() {
  const d = new Date();
  const two = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

const asText = (value) =>
  value === null || value === undefined ? "" : String(value);

// `messages` replaces the texts of the page's language, which are otherwise
// read when a value is checked.
export function fieldsSchema(fields, messages) {
  return z.object(
    Object.fromEntries(
      fields.map((field) => [
        field.name,
        z.preprocess(
          asText,
          z
            .string()
            .trim()
            .superRefine((value, ctx) => {
              const message = problemOf(
                field,
                value,
                messages || currentMessages(),
              );
              if (message) ctx.addIssue({ code: "custom", message });
            }),
        ),
      ]),
    ),
  );
}

// { fieldName: message } for values that do not pass, for the mocks.
export function schemaErrors(schema, values) {
  const result = schema.safeParse(values);
  if (result.success) return {};
  const errors = {};
  for (const issue of result.error.issues) {
    const name = issue.path[0];
    if (!errors[name]) errors[name] = issue.message;
  }
  return errors;
}
