import { isAddress } from "ethers";
import { z } from "zod";

export const batchIdSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z]{3}-\d{4}-[A-HJ-NP-Z2-9]{4}$/,
    "must be a batch id like NAB-2026-7K3Q",
  );
export const txHashSchema = z
  .string()
  .regex(/^0x[0-9a-fA-F]{64}$/, "must be a tx hash")
  .toLowerCase();
export const addressSchema = z
  .string()
  .regex(/^0x[0-9a-fA-F]{40}$/, "must be a 0x address");
// ethers' isAddress is stricter than the regex above (checks the EIP-55
// checksum for mixed-case input), which is what auth and the participant
export const walletAddressSchema = z
  .string()
  .refine(isAddress, "must be a valid wallet address");
export const attachmentSchema = z.object({
  name: z.string().trim().min(1).max(255),
  sha256: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "must be a SHA-256 hash of 64 hex characters")
    .toLowerCase(),
});
export const attachmentsSchema = z
  .array(attachmentSchema)
  .max(10)
  .refine(
    (list) => new Set(list.map((item) => item.sha256)).size === list.length,
    "attachments must not repeat a file",
  )
  .optional();
export const CERTIFICATE_FILES_MAX = 10;
export const certificateFilesSchema = z
  .array(attachmentSchema)
  .max(CERTIFICATE_FILES_MAX)
  .refine(
    (list) => new Set(list.map((item) => item.sha256)).size === list.length,
    "certificate files must not repeat a file",
  );
export const requiredText = z
  .string()
  .refine((value) => value.trim().length > 0, "must not be empty");

// Tells whether a value is a number greater than 0.
const isPositiveQuantity = (value) => {
  const text = typeof value === "string" ? value.trim() : value;
  if (text === "") return false;
  const number = Number(text);
  return Number.isFinite(number) && number > 0;
};

export const quantitySchema = z
  .union([z.string(), z.number()])
  .refine(isPositiveQuantity, "must be a number greater than 0");

// Tells whether a quantity has at most two decimals.
const hasAtMostTwoDecimals = (value) => {
  const cents = Number(typeof value === "string" ? value.trim() : value) * 100;
  return Math.abs(cents - Math.round(cents)) < 1e-6;
};

export const recordQuantitySchema = quantitySchema.refine(
  hasAtMostTwoDecimals,
  "must have at most 2 decimals",
);

// Tells whether a YYYY-MM-DD string is a real calendar date.
const isCalendarDate = (value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date as YYYY-MM-DD")
  .refine(isCalendarDate, "must be a real calendar date");

const hasAtMostSixDecimals = (value) =>
  Math.abs(value * 1e6 - Math.round(value * 1e6)) < 1e-6;

const coordinate = (limit) =>
  z
    .number()
    .min(-limit)
    .max(limit)
    .refine(hasAtMostSixDecimals, "must have at most 6 decimals");

export const placeSchema = z
  .string()
  .max(255)
  .refine((value) => value.trim().length > 0, "must not be empty");

export const latitudeSchema = coordinate(90);
export const longitudeSchema = coordinate(180);

const coordinateState = (value) => {
  if (value === undefined) return "missing";
  return value === null ? "cleared" : "set";
};

export const coordinatePair =
  (latitudeField, longitudeField) => (value, ctx) => {
    const latitude = coordinateState(value[latitudeField]);
    const longitude = coordinateState(value[longitudeField]);
    if (latitude === longitude) return;
    const missingLatitude =
      latitude === "missing" ||
      (longitude !== "missing" && latitude === "cleared");
    ctx.addIssue({
      code: "custom",
      path: [missingLatitude ? latitudeField : longitudeField],
      message: `${latitudeField} and ${longitudeField} must be sent together`,
    });
  };

export const coordinatesTogether = coordinatePair("latitude", "longitude");
