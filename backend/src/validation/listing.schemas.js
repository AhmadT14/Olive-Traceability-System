import { z } from "zod";
import {
  addressSchema,
  attachmentsSchema,
  batchIdSchema,
  dateSchema,
  quantitySchema,
  requiredText,
} from "./common.schemas.js";

const destination = {
  batchId: batchIdSchema,
  destinationAddress: addressSchema,
};

const oilFields = {
  product_condition: requiredText,
  packaging_condition: requiredText,
  notes: z.string().optional(),
  attachments: attachmentsSchema,
};

export const millListingSchema = z.object({
  ...destination,
  pressing_date: dateSchema,
  extraction_method: requiredText,
  output_quantity: quantitySchema,
  oil_quality: requiredText,
  packaging_details: requiredText,
  qr_code_reference: requiredText,
  notes: z.string().optional(),
  attachments: attachmentsSchema,
});

export const storageListingSchema = z.object({
  ...destination,
  quantity_released: quantitySchema,
  storage_end_date: dateSchema,
  ...oilFields,
  loading_details: requiredText,
});

const shipmentFields = {
  quantity_shipped: quantitySchema,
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
