import { t } from "../i18n";
import { categoryOptions } from "./categories";
import { parseLocation, pointOf } from "./LocationField/location";
import { fieldsSchema, schemaErrors } from "./schema";

// Profile fields and their checks, shared by Settings, the signup form and
// the admin's register form. Every field is required and must not be blank
// (API.md "Profile details keys"): the five shared ones and every `details`
// key of the role, except `certificationDetails`, the optional names of the
// quality certificates (their PDFs go in `certificateFiles`). Capacities are numbers above 0. `name` is the farm,
// company, facility or business name for every role; `details` has no name
// keys.

// The label and the hint are read when shown (i18n/locales
// `profileFields.<name>` and `profileHints.<name>`, the texts of
// BUSINESS_DETAILS.md), so they follow the language. Every profile field is
// required.
const field = (name, type, extra = {}) => ({
  name,
  type,
  required: true,
  ...extra,
  get label() {
    return t(`profileFields.${name}`);
  },
  get hint() {
    return t(`profileHints.${name}`, { defaultValue: "" });
  },
});
const text = (name, max) => field(name, "text", { max });
const area = (name) => field(name, "textarea", { max: 5000 });
const amount = (name) => field(name, "number", { positive: true });
// API.md "Categories": a code (or several, `choices`) from GET /categories,
// and the text for "other", required only with "other".
const category = (name, other, type = "category") => [
  Object.defineProperties(field(name, type, { category: name, other }), {
    otherLabel: {
      enumerable: true,
      get: () => t(`profileFields.${other}`),
    },
    otherHint: {
      enumerable: true,
      get: () => t(`profileHints.${other}`, { defaultValue: "" }),
    },
  }),
  field(other, "text", { otherOf: name, max: 255, required: false }),
];

// `address` is the postal address.
export const PROFILE_BASE = [
  text("name", 255),
  field("location", "location", { max: 255 }),
  field("contactPhone", "tel", { max: 64 }),
  field("email", "email", { max: 255 }),
  text("address", 5000),
];

// Optional: the names of the quality certificates, with their PDFs attached
// under it (`certificateFiles`). The licence is a separate PDF.
const CERTIFICATIONS = field("certificationDetails", "textarea", {
  max: 5000,
  required: false,
});

// Role details with the camelCase keys from API.md.
const DETAILS = {
  FARMER: [CERTIFICATIONS],
  TRANSPORTER: [area("vehicleDetails"), area("licenseDetails")],
  MILL: [amount("processingCapacity"), CERTIFICATIONS],
  STORAGE: [
    amount("storageCapacity"),
    area("storageConditions"),
    CERTIFICATIONS,
  ],
  EXPORTER: [
    area("exportLicenseDetails"),
    ...category("destinationMarkets", "destinationMarketsOther", "choices"),
  ],
  IMPORTER: [area("importLicenseDetails"), area("distributionDetails")],
  RETAILER: [
    area("retailLicenseDetails"),
    ...category("businessType", "businessTypeOther"),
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
// certificationDetails).
export function detailFields(roles) {
  const seen = new Set();
  return fieldsOf(roles).filter((f) => !seen.has(f.name) && seen.add(f.name));
}

// The roles that list quality certificates, and so may attach their PDFs.
export const hasCertificates = (roles) =>
  detailFields(roles).some((f) => f.name === "certificationDetails");

// The Zod schema of a profile form: the shared fields and the roles' details
// side by side.
export function profileSchema(roles, messages) {
  const fields = [...PROFILE_BASE, ...detailFields(roles)];
  const others = fields.filter((f) => f.otherOf);
  return fieldsSchema(fields, messages).superRefine((values, ctx) => {
    for (const f of others) {
      if (
        // Checked values are text: several choices are "jordan,other" here.
        String(values[f.otherOf]).split(",").includes("other") &&
        !String(values[f.name] ?? "").trim()
      )
        ctx.addIssue({
          code: "custom",
          path: [f.name],
          message: t("record.needOther"),
        });
    }
  });
}

// A saved category value as a form value: codes that are on the list, so
// text saved before the categories is chosen again.
function categoryValue(f, value) {
  const codes = categoryOptions(f.category).map((o) => o.value);
  if (f.type === "choices") {
    const list = Array.isArray(value) ? value : [];
    return codes.length ? list.filter((c) => codes.includes(c)) : list;
  }
  const text = value === null || value === undefined ? "" : String(value);
  return codes.length && !codes.includes(text) ? "" : text;
}

// A profile as it is stored ({ name, ..., details }) as form values: strings,
// with the details of every role next to the shared fields.
// The map point goes in latitude and longitude; a location saved before them
// as "Place (lat, lng)" is split.
export function profileValues(profile) {
  const flat = { ...(profile || {}), ...((profile && profile.details) || {}) };
  const fields = [
    ...PROFILE_BASE,
    ...detailFields(Object.keys(PROFILE_DETAILS)),
  ];
  const values = Object.fromEntries(
    fields.map((f) => [
      f.name,
      f.category
        ? categoryValue(f, flat[f.name])
        : flat[f.name] === null || flat[f.name] === undefined
          ? ""
          : String(flat[f.name]),
    ]),
  );
  const old = parseLocation(values.location);
  values.location = old.name;
  const point =
    typeof flat.latitude === "number"
      ? { lat: flat.latitude, lng: flat.longitude }
      : old.point;
  values.latitude = point ? String(point.lat) : "";
  values.longitude = point ? String(point.lng) : "";
  values.certificateFiles = (profile && profile.certificateFiles) || [];
  return values;
}

// What the API takes, from a form's values.
// The map point goes as two numbers, or not at all. `clearPoint`: send both as
// null when there is no point, to remove a stored one (Settings and the admin's
// registration; an application takes no null).
export function buildProfile(values, roles, { clearPoint = false } = {}) {
  const picked = (f) =>
    !f.otherOf || [values[f.otherOf]].flat().includes("other");
  const valueOf = (f) =>
    f.type === "choices"
      ? [values[f.name] || []].flat()
      : String(values[f.name] ?? "").trim();
  // An optional field left empty is not sent: the API refuses a blank one.
  const filled = (f) => f.required || [valueOf(f)].flat().join("") !== "";
  const pick = (fields) =>
    Object.fromEntries(
      fields
        .filter(picked)
        .filter(filled)
        .map((f) => [f.name, valueOf(f)]),
    );
  const profile = { ...pick(PROFILE_BASE), details: pick(detailFields(roles)) };
  if (hasCertificates(roles)) {
    profile.certificateFiles = (values.certificateFiles || []).map(
      ({ name, sha256 }) => ({ name, sha256 }),
    );
  }
  const point = pointOf(values.latitude, values.longitude);
  if (point || clearPoint) {
    profile.latitude = point ? point.lat : null;
    profile.longitude = point ? point.lng : null;
  }
  return profile;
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
