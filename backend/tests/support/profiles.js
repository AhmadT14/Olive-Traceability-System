export const PROFILE_DETAILS = {
  FARMER: { farmName: "Olive Grove", certificationDetails: "organic" },
  TRANSPORTER: {
    companyName: "Al-Amal Transport",
    vehicleDetails: "truck, 8 t",
    licenseDetails: "licensed carrier",
  },
  MILL: {
    facilityName: "Al-Salam Olive Mill",
    processingCapacity: 5000,
    certificationDetails: "ISO 22000",
  },
  STORAGE: {
    facilityName: "Hebron Oil Storage",
    storageCapacity: 20000,
    storageConditions: "temperature controlled",
    certificationDetails: "food safety audited",
  },
  EXPORTER: {
    companyName: "Palestine Olive Exports",
    exportLicenseDetails: "on file",
    destinationMarkets: ["jordan"],
  },
  IMPORTER: {
    businessName: "Levant Gourmet Imports",
    importLicenseDetails: "on file",
    distributionDetails: "regional",
  },
  RETAILER: {
    businessName: "Green Table Market",
    retailLicenseDetails: "on file",
    businessType: "grocery",
  },
};

export const profileFor = (role, name = "Olive Grove") => ({
  name,
  contactPhone: "+970 59 000 0000",
  email: "participant@example.test",
  address: "Main street 1",
  location: "Jenin",
  details: PROFILE_DETAILS[role],
});
