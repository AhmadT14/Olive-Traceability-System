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
import { categorySchema, otherFields, otherRule } from "./categories.js";

const destination = {
  batchId: batchIdSchema,
  destinationAddress: addressSchema,
};

const oilFields = {
  product_condition: categorySchema("product_condition"),
  packaging_condition: categorySchema("packaging_condition"),
  notes: z.string().optional(),
  attachments: attachmentsSchema,
};

const MILL_OTHER = ["extraction_method", "packaging_type"];

const millListingFields = z.object({
  ...destination,
  pressing_date: dateSchema,
  extraction_method: categorySchema("extraction_method"),
  output_quantity: recordQuantitySchema,
  oil_quality: categorySchema("oil_quality"),
  packaging_type: categorySchema("packaging_type").optional(),
  packaging_details: requiredText,
  qr_code_reference: requiredText,
  notes: z.string().optional(),
  attachments: attachmentsSchema,
  ...otherFields(...MILL_OTHER),
});

export const millListingSchema = millListingFields.superRefine(
  otherRule(...MILL_OTHER),
);

export const millListingRecordSchema = millListingFields
  .omit({ batchId: true, destinationAddress: true })
  .extend({ txHash: txHashSchema })
  .superRefine(otherRule(...MILL_OTHER));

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
