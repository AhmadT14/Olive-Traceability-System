import { z } from "zod";
import {
  addressSchema,
  attachmentsSchema,
  batchIdSchema,
  recordQuantitySchema,
  requiredText,
  txHashSchema,
} from "./common.schemas.js";
import { categorySchema, otherFields, otherRule } from "./categories.js";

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
  pickup_condition: categorySchema("pickup_condition"),
  olive_condition: categorySchema("olive_condition"),
});

export const oilPickupSchema = z.object({
  txHash: txHashSchema,
  ...pickupFields,
  oil_condition: categorySchema("oil_condition"),
  packaging_condition: categorySchema("packaging_condition"),
});

const deliveryFields = {
  txHash: txHashSchema,
  quantity_delivered: recordQuantitySchema,
  unloading_details: requiredText,
  transport_conditions: requiredText,
  notes: z.string().optional(),
  delay_minutes: z.number().int().min(0).optional(),
  delay_reason: categorySchema("delay_reason").optional(),
  delay_location: categorySchema("delay_location").optional(),
  ...otherFields("delay_reason", "delay_location"),
  attachments: attachmentsSchema,
};

// Requires a reason for a delay, and a location only for a checkpoint delay.
const delayRule = (value, ctx) => {
  otherRule("delay_reason", "delay_location")(value, ctx);
  const atCheckpoint = value.delay_reason === "checkpoint";
  if (value.delay_location !== undefined && !atCheckpoint) {
    ctx.addIssue({
      code: "custom",
      path: ["delay_location"],
      message: "allowed only when delay_reason is checkpoint",
    });
  }
  if (!(value.delay_minutes > 0)) return;
  if (value.delay_reason === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["delay_reason"],
      message: "required when delay_minutes is greater than 0",
    });
  }
  if (atCheckpoint && value.delay_location === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["delay_location"],
      message: "required when a delay at a checkpoint is reported",
    });
  }
};

const oliveDeliveryFields = z.object({
  ...deliveryFields,
  olive_condition: categorySchema("olive_condition"),
});

const oilDeliveryFields = z.object({
  ...deliveryFields,
  oil_condition: categorySchema("oil_condition"),
  packaging_condition: categorySchema("packaging_condition"),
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
