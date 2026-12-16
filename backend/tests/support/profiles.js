export const PROFILE_DETAILS = {
  FARMER: { certificationDetails: "organic" },
  TRANSPORTER: {
    vehicleDetails: "truck, 8 t",
    licenseDetails: "licensed carrier",
  },
  MILL: {
    processingCapacity: 5000,
    certificationDetails: "ISO 22000",
  },
  STORAGE: {
    storageCapacity: 20000,
    storageConditions: "temperature controlled",
    certificationDetails: "food safety audited",
  },
  EXPORTER: {
    exportLicenseDetails: "on file",
    destinationMarkets: ["jordan"],
  },
  IMPORTER: {
    importLicenseDetails: "on file",
    distributionDetails: "regional",
  },
  RETAILER: {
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
