// Role-specific profile `details` per API role, with the camelCase keys from
// "Profile details keys" in API.md. Capacities take free text, because the
// backend gives no unit.

const text = (name, label, max) => ({ name, label, type: "text", max });
const area = (name, label) => ({ name, label, type: "textarea" });

export const PROFILE_DETAILS = {
  FARMER: [
    text("farmName", "Farm name", 255),
    area("certificationDetails", "Certifications"),
  ],
  TRANSPORTER: [
    text("companyName", "Company name", 255),
    area("vehicleDetails", "Vehicles"),
    area("licenseDetails", "Transport license"),
  ],
  MILL: [
    text("facilityName", "Facility name", 255),
    text("processingCapacity", "Processing capacity"),
    area("certificationDetails", "Certifications"),
  ],
  STORAGE: [
    text("facilityName", "Facility name", 255),
    text("storageCapacity", "Storage capacity"),
    area("storageConditions", "Storage conditions"),
    area("certificationDetails", "Certifications"),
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

// API.md: no route uses the name keys (profile.name is what every page
// shows), so the form leaves them out. The backend still accepts them.
const NAME_KEYS = ["farmName", "facilityName", "companyName", "businessName"];

const fieldsOf = (roles) =>
  roles.flatMap((role) => PROFILE_DETAILS[role] || []);

// Every key the backend accepts for these roles.
export function detailKeys(roles) {
  return [...new Set(fieldsOf(roles).map((f) => f.name))];
}

// The form fields for these roles, each key once, without the name keys.
export function detailFields(roles) {
  const seen = new Set(NAME_KEYS);
  return fieldsOf(roles).filter((f) => !seen.has(f.name) && seen.add(f.name));
}
