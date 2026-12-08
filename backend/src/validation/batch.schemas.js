import { z } from "zod";
import {
  addressSchema,
  attachmentsSchema,
  batchIdSchema,
  dateSchema,
  recordQuantitySchema,
  requiredText,
  txHashSchema,
} from "./common.schemas.js";

const requiredBatchFields = {
  harvest_date: dateSchema,
  location: z.string().trim().min(1).max(255),
  olive_type: z.string().trim().min(1).max(128),
};

export const createBatchSchema = z.object({
  txHash: txHashSchema,
  batchId: batchIdSchema,
  ...requiredBatchFields,
  quantity: recordQuantitySchema,
  cultivation_method: requiredText,
  irrigation_method: requiredText,
  fertilizer_details: requiredText,
  pesticide_details: requiredText,
  harvesting_method: requiredText,
  quality_details: requiredText,
  farm_notes: z.string().optional(),
  attachments: attachmentsSchema,
});

export const farmPreparationSchema = z.object({
  batchId: batchIdSchema,
  destinationAddress: addressSchema,
  ...requiredBatchFields,
  quantity: recordQuantitySchema,
  cultivation_method: requiredText,
  irrigation_method: requiredText,
  fertilizer_details: requiredText,
  pesticide_details: requiredText,
  harvesting_method: requiredText,
  quality_details: requiredText,
  farm_notes: z.string().optional(),
  attachments: attachmentsSchema,
});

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
