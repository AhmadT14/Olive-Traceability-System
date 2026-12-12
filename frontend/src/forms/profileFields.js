import { t } from "../i18n";
import { fieldsSchema, schemaErrors } from "./schema";

// Profile fields and their checks, shared by Settings, the signup form and
// the admin's register form. Every field is required and must not be blank
// (API.md "Profile details keys"): the five shared ones and every `details`
// key of the role, the name keys included. Capacities are numbers above 0.

// The label is read when shown (i18n/locales `profileFields.<name>`), so it
// follows the language. Every profile field is required.
const field = (name, type, extra = {}) => ({
  name,
  type,
  required: true,
  ...extra,
  get label() {
    return t(`profileFields.${name}`);
  },
});
const text = (name, max) => field(name, "text", { max });
const area = (name) => field(name, "textarea", { max: 5000 });
const amount = (name) => field(name, "number", { positive: true });

// `address` is the postal address.
export const PROFILE_BASE = [
  text("name", 255),
  field("location", "location", { max: 255 }),
  field("contactPhone", "tel", { max: 64 }),
  field("email", "email", { max: 255 }),
  text("address", 5000),
];

// Required by the backend even for a facility that has none, so the hint says
// what to write then. The licence is a separate PDF.
const CERTIFICATIONS = Object.defineProperty(
  area("certificationDetails"),
  "hint",
  { enumerable: true, get: () => t("record.certificationsHint") },
);

// Role details with the camelCase keys from API.md.
const DETAILS = {
  FARMER: [text("farmName", 255), CERTIFICATIONS],
  TRANSPORTER: [
    text("companyName", 255),
    area("vehicleDetails"),
    area("licenseDetails"),
  ],
  MILL: [
    text("facilityName", 255),
    amount("processingCapacity"),
    CERTIFICATIONS,
  ],
  STORAGE: [
    text("facilityName", 255),
    amount("storageCapacity"),
    area("storageConditions"),
    CERTIFICATIONS,
  ],
  EXPORTER: [
    text("companyName", 255),
    area("exportLicenseDetails"),
    area("destinationMarkets"),
  ],
  IMPORTER: [
    text("businessName", 255),
    area("importLicenseDetails"),
    area("distributionDetails"),
  ],
  RETAILER: [
    text("businessName", 255),
    area("retailLicenseDetails"),
    text("businessType", 128),
  ],
};
export const PROFILE_DETAILS = DETAILS;

const fieldsOf = (roles) =>
  roles.flatMap((role) => PROFILE_DETAILS[role] || []);

// Every key the backend accepts for these roles.
export function detailKeys(roles) {
  return [...new Set(fieldsOf(roles).map((f) => f.name))];
}

// The form fields for these roles, each key once (MILL and STORAGE share
// facilityName and certificationDetails).
export function detailFields(roles) {
  const seen = new Set();
  return fieldsOf(roles).filter((f) => !seen.has(f.name) && seen.add(f.name));
}

// The Zod schema of a profile form: the shared fields and the roles' details
// side by side.
export function profileSchema(roles, messages) {
  return fieldsSchema([...PROFILE_BASE, ...detailFields(roles)], messages);
}

// A profile as it is stored ({ name, ..., details }) as form values: strings,
// with the details of every role next to the shared fields.
export function profileValues(profile) {
  const flat = { ...(profile || {}), ...((profile && profile.details) || {}) };
  const names = [
    ...PROFILE_BASE.map((f) => f.name),
    ...detailKeys(Object.keys(PROFILE_DETAILS)),
  ];
  return Object.fromEntries(
    names.map((name) => [
      name,
      flat[name] === null || flat[name] === undefined ? "" : String(flat[name]),
    ]),
  );
}

// What the API takes, from a form's values.
export function buildProfile(values, roles) {
  const pick = (fields) =>
    Object.fromEntries(
      fields.map(({ name }) => [name, String(values[name] ?? "").trim()]),
    );
  return { ...pick(PROFILE_BASE), details: pick(detailFields(roles)) };
}

// A registration profile ({ name, ..., details }) checked for one role, as
// the backend's zod `fieldErrors` ({ field: [message] }). Used by the mocks.
export function profileFieldErrors(profile, role) {
  const flat = { ...(profile || {}), ...((profile && profile.details) || {}) };
  return Object.fromEntries(
    Object.entries(schemaErrors(profileSchema([role]), flat)).map(
      ([name, message]) => [name, [message]],
    ),
  );
}

// { field: message } for the role `details` fields only. Used by the mocks.
export function validateDetails(values, details) {
  return schemaErrors(fieldsSchema(details), values);
}
