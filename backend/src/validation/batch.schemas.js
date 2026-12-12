import { z } from "zod";
import {
  addressSchema,
  attachmentsSchema,
  batchIdSchema,
  coordinatesTogether,
  dateSchema,
  latitudeSchema,
  longitudeSchema,
  recordQuantitySchema,
  requiredText,
  txHashSchema,
} from "./common.schemas.js";
import { categorySchema, otherFields, otherRule } from "./categories.js";

const requiredBatchFields = {
  harvest_date: dateSchema,
  location: categorySchema("location"),
  olive_type: categorySchema("olive_type"),
};

const FARM_OTHER = [
  "olive_type",
  "cultivation_method",
  "irrigation_method",
  "harvesting_method",
];

const farmPlaceFields = {
  location_name: z
    .string()
    .trim()
    .min(1, "must not be empty")
    .max(255)
    .optional(),
  latitude: latitudeSchema.optional(),
  longitude: longitudeSchema.optional(),
  ...otherFields(...FARM_OTHER),
};

const farmRules = (record, ctx) => {
  otherRule(...FARM_OTHER)(record, ctx);
  coordinatesTogether(record, ctx);
};

export const createBatchSchema = z
  .object({
    txHash: txHashSchema,
    batchId: batchIdSchema,
    ...requiredBatchFields,
    quantity: recordQuantitySchema,
    cultivation_method: categorySchema("cultivation_method"),
    irrigation_method: categorySchema("irrigation_method"),
    fertilizer_details: requiredText,
    pesticide_details: requiredText,
    harvesting_method: categorySchema("harvesting_method"),
    quality_details: requiredText,
    farm_notes: z.string().optional(),
    ...farmPlaceFields,
    attachments: attachmentsSchema,
  })
  .superRefine(farmRules);

export const farmPreparationSchema = z
  .object({
    batchId: batchIdSchema,
    destinationAddress: addressSchema,
    ...requiredBatchFields,
    quantity: recordQuantitySchema,
    cultivation_method: categorySchema("cultivation_method"),
    irrigation_method: categorySchema("irrigation_method"),
    fertilizer_details: requiredText,
    pesticide_details: requiredText,
    harvesting_method: categorySchema("harvesting_method"),
    quality_details: requiredText,
    farm_notes: z.string().optional(),
    ...farmPlaceFields,
    attachments: attachmentsSchema,
  })
  .superRefine(farmRules);

export const verifyBatchesSchema = z.object({
  batchIds: z
    .array(batchIdSchema)
    .min(1)
    .max(50)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "batchIds must not repeat a batch",
    ),
});
