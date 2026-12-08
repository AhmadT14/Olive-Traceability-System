import { badRequest, internalError, unprocessable } from "../errors.js";
import {
  applicationStatusQuerySchema,
  batchIdParamSchema,
  batchSearchQuerySchema,
  delaysQuerySchema,
  textQuerySchema,
  receiptTypeQuerySchema,
  destinationRoleQuerySchema,
  jobIdParamSchema,
  jobStatusQuerySchema,
  limitQuerySchema,
  mineQuerySchema,
  offsetQuerySchema,
  sha256ParamSchema,
  txHashParamSchema,
  walletAddressParamSchema,
} from "./request.schemas.js";

// -- bodies ---------------------------------------------------------------
//
// A request body that is missing entirely (or is not a JSON object) is a
// malformed request -> 400. A body that is present but fails its schema is
// syntactically fine and semantically invalid -> 422.
export function parseBody(schema, payload) {
  if (
    payload === undefined ||
    payload === null ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    throw badRequest("invalid payload");
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw unprocessable("invalid payload", parsed.error.flatten());
  }
  return parsed.data;
}

// -- path parameters and query strings ------------------------------------
//
// These keep the endpoint-specific messages and 400 status that the original
// hand-written checks returned.
export function parseBatchId(raw) {
  const parsed = batchIdParamSchema.safeParse(raw);
  if (!parsed.success) throw badRequest("invalid batch id");
  return parsed.data;
}

// Parses the batch ID in a request body or throws a 400.
export function parseBatchIdFromBody(body) {
  const parsed = batchIdParamSchema.safeParse(body?.batchId);
  if (!parsed.success) throw badRequest("invalid batch id");
  return parsed.data;
}

// Parses a tx hash or throws a 400.
export function parseTxHash(raw) {
  const parsed = txHashParamSchema.safeParse(raw);
  if (!parsed.success) throw badRequest("invalid tx hash");
  return parsed.data;
}

// Parses a wallet address or throws a 400.
export function parseWalletAddress(raw) {
  const parsed = walletAddressParamSchema.safeParse(raw);
  if (!parsed.success) throw badRequest("invalid address");
  return parsed.data;
}

// Parses the destination role query or throws a 400.
export function parseDestinationRole(raw) {
  const parsed = destinationRoleQuerySchema.safeParse(raw);
  if (!parsed.success) throw badRequest("role must be MILL");
  return parsed.data;
}

export function parseJobId(raw) {
  const parsed = jobIdParamSchema.safeParse(raw);
  if (!parsed.success) throw badRequest("invalid job id");
  return parsed.data;
}

export function parseApplicationStatusQuery(raw) {
  const parsed = applicationStatusQuerySchema.safeParse(raw);
  if (!parsed.success) {
    throw badRequest("status must be pending, approved or rejected");
  }
  return parsed.data;
}

export function parseMineQuery(raw) {
  const parsed = mineQuerySchema.safeParse(raw);
  if (!parsed.success) throw badRequest("mine must be true or false");
  return parsed.data === "true";
}

export function parseJobStatusQuery(raw, mine) {
  const parsed = jobStatusQuerySchema.safeParse(raw);
  if (!parsed.success) throw badRequest("status must be completed");
  if (parsed.data && !mine) throw badRequest("status requires mine=true");
  return parsed.data;
}

export function parseSha256(raw) {
  const parsed = sha256ParamSchema.safeParse(raw);
  if (!parsed.success) throw badRequest("invalid file hash");
  return parsed.data;
}

export function parseTextQuery(raw) {
  const parsed = textQuerySchema.safeParse(raw);
  if (!parsed.success) {
    throw badRequest("query must be a text of at most 100 characters");
  }
  return parsed.data || undefined;
}

// Parses the receipt details type query or throws a 400.
export function parseReceiptTypeQuery(raw) {
  const parsed = receiptTypeQuerySchema.safeParse(raw);
  if (!parsed.success) {
    throw badRequest(
      "detailsType must be mill_intake, storage_intake, exporter_intake, importer_intake or retailer_intake",
    );
  }
  return parsed.data;
}

export function parseDelaysQuery(query) {
  const parsed = delaysQuerySchema.safeParse({
    reason: query?.reason,
    minMinutes: query?.minMinutes,
    transporter: query?.transporter,
  });
  if (!parsed.success) {
    throw badRequest("invalid delay filter", parsed.error.flatten());
  }
  return { ...parsed.data, reason: parsed.data.reason || undefined };
}

export function parseBatchSearchQuery(query) {
  const parsed = batchSearchQuerySchema.safeParse({
    query: query?.query,
    stage: query?.stage,
    harvestFrom: query?.harvestFrom,
    harvestTo: query?.harvestTo,
  });
  if (!parsed.success) {
    throw badRequest("invalid search", parsed.error.flatten());
  }
  const { query: text, ...filters } = parsed.data;
  return { ...filters, query: text || undefined };
}

export function parsePageQuery(query) {
  const limit = limitQuerySchema.safeParse(query?.limit);
  if (!limit.success) {
    throw badRequest("limit must be an integer from 1 to 100");
  }
  const offset = offsetQuerySchema.safeParse(query?.offset);
  if (!offset.success) {
    throw badRequest("offset must be a non-negative integer");
  }
  return { limit: limit.data, offset: offset.data ?? 0 };
}

export function pageOf(items, { limit, offset }) {
  return items.slice(offset, limit === undefined ? undefined : offset + limit);
}

// Checks a response body against its schema or throws a 500.
export function parseResponse(schema, payload, label = "response") {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw internalError(
      "internal server error",
      new Error(
        `${label} does not match its schema: ${JSON.stringify(
          parsed.error.flatten(),
        )}`,
      ),
    );
  }
  return payload;
}
