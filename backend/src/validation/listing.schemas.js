import { z } from "zod";
import {
  addressSchema,
  attachmentsSchema,
  batchIdSchema,
  dateSchema,
  recordQuantitySchema,
  requiredText,
} from "./common.schemas.js";
import {
  conditionSchema,
  extractionMethodSchema,
  oilGradeSchema,
  packagingConditionSchema,
} from "./categories.js";

const destination = {
  batchId: batchIdSchema,
  destinationAddress: addressSchema,
};

const oilFields = {
  product_condition: conditionSchema,
  packaging_condition: packagingConditionSchema,
  notes: z.string().optional(),
  attachments: attachmentsSchema,
};

export const millListingSchema = z.object({
  ...destination,
  pressing_date: dateSchema,
  extraction_method: extractionMethodSchema,
  output_quantity: recordQuantitySchema,
  oil_quality: oilGradeSchema,
  packaging_details: requiredText,
  qr_code_reference: requiredText,
  notes: z.string().optional(),
  attachments: attachmentsSchema,
});

export const storageListingSchema = z.object({
  ...destination,
  quantity_released: recordQuantitySchema,
  storage_end_date: dateSchema,
  ...oilFields,
  loading_details: requiredText,
});

const shipmentFields = {
  quantity_shipped: recordQuantitySchema,
  shipment_details: requiredText,
  ...oilFields,
};

export const exporterListingSchema = z.object({
  ...destination,
  ...shipmentFields,
});

export const importerListingSchema = z.object({
  ...destination,
  ...shipmentFields,
});
