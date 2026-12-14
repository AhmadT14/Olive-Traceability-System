import { z } from "zod";
import {
  attachmentSchema,
  coordinatesTogether,
  latitudeSchema,
  longitudeSchema,
  quantitySchema,
} from "./common.schemas.js";
import {
  CATEGORIES,
  categorySchema,
  destinationMarketsSchema,
  otherFields,
  otherRule,
} from "./categories.js";

// Builds a schema for non-empty text up to max characters.
const filled = (max) =>
  z
    .string()
    .max(max)
    .refine((value) => value.trim().length > 0, "must not be empty");

const text = filled(5000);

export const profileDetailsSchemas = {
  FARMER: z.object({
    farmName: filled(255),
    certificationDetails: text,
  }),
  TRANSPORTER: z.object({
    companyName: filled(255),
    vehicleDetails: text,
    licenseDetails: text,
  }),
  MILL: z.object({
    facilityName: filled(255),
    processingCapacity: quantitySchema,
    certificationDetails: text,
  }),
  STORAGE: z.object({
    facilityName: filled(255),
    storageCapacity: quantitySchema,
    storageConditions: text,
    certificationDetails: text,
  }),
  EXPORTER: z
    .object({
      companyName: filled(255),
      exportLicenseDetails: text,
      destinationMarkets: destinationMarketsSchema,
      ...otherFields("destinationMarkets"),
    })
    .superRefine(otherRule("destinationMarkets")),
  IMPORTER: z.object({
    businessName: filled(255),
    importLicenseDetails: text,
    distributionDetails: text,
  }),
  RETAILER: z
    .object({
      businessName: filled(255),
      retailLicenseDetails: text,
      businessType: categorySchema("businessType"),
      ...otherFields("businessType"),
    })
    .superRefine(otherRule("businessType")),
};

const profileFields = z.object({
  name: z.string().trim().min(1).max(255),
  contactPhone: filled(64),
  email: z.string().email().max(255),
  address: text,
  location: filled(255),
  availability: z.string().max(32).optional(),
  details: z.record(z.string(), z.unknown()),
  licenseCertificate: attachmentSchema.optional(),
});

export const profileSchema = profileFields
  .extend({
    latitude: latitudeSchema.optional(),
    longitude: longitudeSchema.optional(),
  })
  .superRefine(coordinatesTogether);

export const registrationProfileSchema = profileFields
  .extend({
    latitude: latitudeSchema.nullable().optional(),
    longitude: longitudeSchema.nullable().optional(),
  })
  .superRefine(coordinatesTogether);

const availabilityValues = ["available", "unavailable"];

export const updateAvailabilitySchema = z.object({
  availability: z.enum(availabilityValues),
});

// A participant edits their own profile field by field. Availability has its
// own endpoint, so it is not accepted here.
export const updateProfileSchema = profileFields
  .omit({ availability: true })
  .partial()
  .extend({
    latitude: latitudeSchema.nullable().optional(),
    longitude: longitudeSchema.nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "provide at least one field to update",
  })
  .superRefine(coordinatesTogether);

const PROFILE_OTHER = ["destinationMarkets", "businessType"];

export const PROFILE_OTHER_FIELDS = Object.fromEntries(
  PROFILE_OTHER.map((field) => [field, CATEGORIES[field].otherField]),
);

export const profileDetailsSchemaForRoles = (roles) => {
  const shape = Object.assign(
    {},
    ...roles.map((role) => profileDetailsSchemas[role]?.shape ?? {}),
  );
  return z
    .object(shape)
    .superRefine(otherRule(...PROFILE_OTHER.filter((field) => field in shape)));
};

// Validates a role's profile details, throwing for an unknown role.
export const validateProfileDetails = (role, details) => {
  const schema = profileDetailsSchemas[role];
  if (!schema)
    throw new Error(`No profile schema registered for role "${role}"`);
  return schema.parse(details ?? {});
};
