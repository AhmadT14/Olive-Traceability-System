import { fieldsSchema, schemaErrors } from "./schema";

// Profile fields and their checks, shared by Settings, the signup form and
// the admin's register form. Every field is required and must not be blank
// (API.md "Profile details keys"): the five shared ones and every `details`
// key of the role, the name keys included. Capacities are numbers above 0.

const text = (name, label, max) => ({ name, label, type: "text", max });
const area = (name, label) => ({ name, label, type: "textarea", max: 5000 });
const amount = (name, label) => ({
  name,
  label,
  type: "number",
  positive: true,
});

const required = (fields) => fields.map((f) => ({ ...f, required: true }));

// `address` is the postal address.
export const PROFILE_BASE = required([
  text("name", "Name", 255),
  text("location", "Location", 255),
  { name: "contactPhone", label: "Phone", type: "tel", max: 64 },
  { name: "email", label: "Email", type: "email", max: 255 },
  text("address", "Postal address", 5000),
]);

// Required by the backend even for a facility that has none, so the hint says
// what to write then. The licence is a separate PDF.
const CERTIFICATIONS = {
  ...area("certificationDetails", "Quality certifications"),
  hint: "For example organic or ISO 22000. If you have none, write None.",
};

// Role details with the camelCase keys from API.md.
const DETAILS = {
  FARMER: [text("farmName", "Farm name", 255), CERTIFICATIONS],
  TRANSPORTER: [
    text("companyName", "Company name", 255),
    area("vehicleDetails", "Vehicles"),
    area("licenseDetails", "Transport license"),
  ],
  MILL: [
    text("facilityName", "Facility name", 255),
    amount("processingCapacity", "Processing capacity"),
    CERTIFICATIONS,
  ],
  STORAGE: [
    text("facilityName", "Facility name", 255),
    amount("storageCapacity", "Storage capacity"),
    area("storageConditions", "Storage conditions"),
    CERTIFICATIONS,
  ],
  EXPORTER: [
    text("companyName", "Company name", 255),
    area("exportLicenseDetails", "Export license"),
    area("destinationMarkets", "Destination markets"),
  ],
  IMPORTER: [
    text("businessName", "Business name", 255),
    area("importLicenseDetails", "Import license"),
    area("distributionDetails", "Distribution"),
  ],
  RETAILER: [
    text("businessName", "Business name", 255),
    area("retailLicenseDetails", "Retail license"),
    text("businessType", "Business type", 128),
  ],
};
export const PROFILE_DETAILS = Object.fromEntries(
  Object.entries(DETAILS).map(([role, fields]) => [role, required(fields)]),
);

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
