import { z } from "zod";
import {
  attachmentsSchema,
  dateSchema,
  recordQuantitySchema,
  requiredText,
} from "./common.schemas.js";
import { categorySchema } from "./categories.js";

export const millReceiptSchema = z.object({
  arrival_condition: categorySchema("arrival_condition"),
  quantity_received: recordQuantitySchema,
  olive_quality: categorySchema("olive_quality"),
  storage_condition: categorySchema("storage_condition"),
  notes: z.string().optional(),
  attachments: attachmentsSchema,
});

const storageReceiptSchema = z.object({
  quantity_received: recordQuantitySchema,
  storage_start_date: dateSchema,
  expected_duration: z.number().int().positive(),
  conditions: requiredText,
  product_condition: categorySchema("product_condition"),
  notes: z.string().optional(),
  attachments: attachmentsSchema,
});

const exporterReceiptSchema = z.object({
  quantity_received: recordQuantitySchema,
  shipment_arrival_details: requiredText,
  received_product_details: requiredText,
  product_condition: categorySchema("product_condition"),
  notes: z.string().optional(),
  attachments: attachmentsSchema,
});

const importerReceiptSchema = exporterReceiptSchema;

const retailerReceiptSchema = z.object({
  quantity_received: recordQuantitySchema,
  final_receipt_details: requiredText,
  product_condition: categorySchema("product_condition"),
  notes: z.string().optional(),
  attachments: attachmentsSchema,
});

// Keyed by the stage the batch is in once the receipt is confirmed, which is the
// receiving participant's own stage. confirmReceipt advances the stage, so a
// receipt that is still being prepared looks up the stage after the batch's
// current one (see prepareReceipt).
export const receiptSchemas = {
  Mill: {
    hashStage: "mill_olive",
    role: "MILL",
    detailsType: "mill_intake",
    schema: millReceiptSchema,
  },
  Storage: {
    hashStage: "storage",
    role: "STORAGE",
    detailsType: "storage_intake",
    schema: storageReceiptSchema,
  },
  Exporter: {
    hashStage: "exporter_intake",
    role: "EXPORTER",
    detailsType: "exporter_intake",
    schema: exporterReceiptSchema,
  },
  Importer: {
    hashStage: "import",
    role: "IMPORTER",
    detailsType: "importer_intake",
    schema: importerReceiptSchema,
  },
  Retailer: {
    hashStage: "retail",
    role: "RETAILER",
    detailsType: "retailer_intake",
    schema: retailerReceiptSchema,
  },
};
