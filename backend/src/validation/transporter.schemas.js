import { z } from "zod";
import {
  addressSchema,
  attachmentsSchema,
  batchIdSchema,
  coordinatePair,
  latitudeSchema,
  longitudeSchema,
  placeSchema,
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
  delay_place: placeSchema.optional(),
  delay_latitude: latitudeSchema.optional(),
  delay_longitude: longitudeSchema.optional(),
  attachments: attachmentsSchema,
};

const PLACE_FIELDS = ["delay_place", "delay_latitude", "delay_longitude"];
const delayPoint = coordinatePair("delay_latitude", "delay_longitude");

// Requires a reason for a delay, the checkpoint for a checkpoint delay and a place for any other.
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
  const elsewhere = value.delay_reason !== undefined && !atCheckpoint;
  const placeFields = PLACE_FIELDS.filter(
    (field) => value[field] !== undefined,
  );
  if (!elsewhere) {
    for (const field of placeFields) {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: "allowed only with a delay_reason other than checkpoint",
      });
    }
  } else {
    delayPoint(value, ctx);
    if (
      value.delay_place === undefined &&
      (value.delay_minutes > 0 || placeFields.length > 0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["delay_place"],
        message: "required when the delay is not at a checkpoint",
      });
    }
  }
  if (!(value.delay_minutes > 0)) {
    const described = ["delay_reason", "delay_location", "delay_place"].some(
      (field) => value[field] !== undefined,
    );
    if (described) {
      ctx.addIssue({
        code: "custom",
        path: ["delay_minutes"],
        message:
          "required above 0 when a delay_reason, delay_location or delay_place is set",
      });
    }
    return;
  }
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
