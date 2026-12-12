import { z } from "zod";
import {
  addressSchema,
  attachmentsSchema,
  batchIdSchema,
  recordQuantitySchema,
  requiredText,
  txHashSchema,
} from "./common.schemas.js";
import {
  conditionSchema,
  DELAY_REASONS,
  packagingConditionSchema,
} from "./categories.js";

const pickupFields = {
  truck_details: requiredText,
  quantity_picked_up: recordQuantitySchema,
  loading_details: requiredText,
  transport_conditions: requiredText,
  notes: z.string().optional(),
  attachments: attachmentsSchema,
};

export const olivePickupSchema = z.object({
  txHash: txHashSchema,
  ...pickupFields,
  pickup_condition: conditionSchema,
  olive_condition: conditionSchema,
});

export const oilPickupSchema = z.object({
  txHash: txHashSchema,
  ...pickupFields,
  oil_condition: conditionSchema,
  packaging_condition: packagingConditionSchema,
});

const deliveryFields = {
  txHash: txHashSchema,
  quantity_delivered: recordQuantitySchema,
  unloading_details: requiredText,
  transport_conditions: requiredText,
  notes: z.string().optional(),
  delay_minutes: z.number().int().min(0).optional(),
  delay_reason: z.enum(DELAY_REASONS).optional(),
  delay_location: z.string().optional(),
  attachments: attachmentsSchema,
};

// Requires a delay reason and location when a delay is reported.
const delayRule = (value, ctx) => {
  if (!(value.delay_minutes > 0)) return;
  if (value.delay_reason === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["delay_reason"],
      message: "required when delay_minutes is greater than 0",
    });
  }
  if (!value.delay_location?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["delay_location"],
      message: "required when delay_minutes is greater than 0",
    });
  }
};

const oliveDeliveryFields = z.object({
  ...deliveryFields,
  olive_condition: conditionSchema,
});

const oilDeliveryFields = z.object({
  ...deliveryFields,
  oil_condition: conditionSchema,
  packaging_condition: packagingConditionSchema,
});

export const oliveDeliverySchema = oliveDeliveryFields.superRefine(delayRule);
export const oilDeliverySchema = oilDeliveryFields.superRefine(delayRule);

export const prepareOlivePickupSchema = olivePickupSchema
  .omit({ txHash: true })
  .extend({ batchId: batchIdSchema });
export const prepareOilPickupSchema = oilPickupSchema
  .omit({ txHash: true })
  .extend({ batchId: batchIdSchema });
export const prepareOliveDeliverySchema = oliveDeliveryFields
  .omit({ txHash: true })
  .extend({ batchId: batchIdSchema, targetAddress: addressSchema })
  .superRefine(delayRule);
export const prepareOilDeliverySchema = oilDeliveryFields
  .omit({ txHash: true })
  .extend({ batchId: batchIdSchema, targetAddress: addressSchema })
  .superRefine(delayRule);
