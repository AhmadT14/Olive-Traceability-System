// Profile fields and their checks, shared by Settings, the signup form and
// the admin's register form. Since the backend update of 2026-11-28 (API.md
// "Profile details keys") every field is required and must not be blank:
// name, contactPhone, email, address, location and every `details` key of
// the role, the name keys included. Capacities are numbers above 0.

const text = (name, label, max) => ({ name, label, type: "text", max });
const area = (name, label) => ({ name, label, type: "textarea", max: 5000 });
const amount = (name, label) => ({ name, label, type: "number", positive: true });

// Role details with the camelCase keys from API.md. Labels end with " *"
// because every key is required.
export const PROFILE_DETAILS = {
  FARMER: [
    text("farmName", "Farm name *", 255),
    area("certificationDetails", "Certifications *"),
  ],
  TRANSPORTER: [
    text("companyName", "Company name *", 255),
    area("vehicleDetails", "Vehicles *"),
    area("licenseDetails", "Transport license *"),
  ],
  MILL: [
    text("facilityName", "Facility name *", 255),
    amount("processingCapacity", "Processing capacity *"),
    area("certificationDetails", "Certifications *"),
  ],
  STORAGE: [
    text("facilityName", "Facility name *", 255),
    amount("storageCapacity", "Storage capacity *"),
    area("storageConditions", "Storage conditions *"),
    area("certificationDetails", "Certifications *"),
  ],
  EXPORTER: [
    text("companyName", "Company name *", 255),
    area("exportLicenseDetails", "Export license *"),
    area("destinationMarkets", "Destination markets *"),
  ],
  IMPORTER: [
    text("businessName", "Business name *", 255),
    area("importLicenseDetails", "Import license *"),
    area("distributionDetails", "Distribution *"),
  ],
  RETAILER: [
    text("businessName", "Business name *", 255),
    area("retailLicenseDetails", "Retail license *"),
    text("businessType", "Business type *", 128),
  ],
};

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

// The shared fields' limits, as the backend checks them.
const BASE_LIMITS = {
  name: 255,
  contactPhone: 64,
  email: 255,
  address: 5000,
  location: 255,
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MESSAGES = {
  required: "This field is required.",
  email: "Enter a valid email address.",
  positive: "Enter a number greater than 0.",
  tooLong: (max) => `Use at most ${max} characters.`,
};

const blank = (value) =>
  value === undefined || value === null || String(value).trim() === "";

// A registration profile ({ name, ..., details }) checked for one role, as
// the backend's zod `fieldErrors` ({ field: [message] }). Used by the mocks.
export function profileFieldErrors(profile, role) {
  const flat = { ...(profile || {}), ...((profile && profile.details) || {}) };
  const errors = validateProfile(flat, detailFields([role]));
  return Object.fromEntries(
    Object.entries(errors).map(([name, text]) => [name, [text]]),
  );
}

// { field: message } for the role `details` fields only, all required.
export function validateDetails(values, details) {
  const errors = {};
  for (const field of details) {
    const value = values[field.name];
    if (blank(value)) {
      errors[field.name] = MESSAGES.required;
    } else if (field.positive) {
      const n = Number(String(value).trim());
      if (!Number.isFinite(n) || n <= 0) errors[field.name] = MESSAGES.positive;
    } else if (field.max && String(value).trim().length > field.max) {
      errors[field.name] = MESSAGES.tooLong(field.max);
    }
  }
  return errors;
}

// { field: message } for a profile form: the five shared fields plus the
// role `details` fields, all required. `values` holds them side by side.
export function validateProfile(values, details) {
  const errors = {};
  for (const [name, max] of Object.entries(BASE_LIMITS)) {
    const value = values[name];
    if (blank(value)) errors[name] = MESSAGES.required;
    else if (String(value).trim().length > max) {
      errors[name] = MESSAGES.tooLong(max);
    }
  }
  if (!errors.email && !EMAIL.test(String(values.email).trim())) {
    errors.email = MESSAGES.email;
  }
  return { ...errors, ...validateDetails(values, details) };
}
