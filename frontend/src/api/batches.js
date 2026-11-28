import { request } from "./client";
import { USE_MOCKS } from "./config";
import {
  chainMock,
  historyMock,
  verifyMock,
  prepareBatchMock,
  saveBatchMock,
  prepareReceiptMock,
  searchBatchesMock,
} from "../mocks/batches";
import { rememberParticipants } from "./participants";

const enc = encodeURIComponent;

// Batch search, newest first: { batches: [{ batchId, farmer: { address,
// name }, oliveType, harvestDate, quantity, stage, status, recordedAt }] }.
// Filters, all optional: query (part of the batch id, olive type or farm
// name), stage, harvestFrom and harvestTo (YYYY-MM-DD, inclusive). Only
// batches whose farm record was saved are listed. Used on the admin page.
export async function searchBatches(filters = {}) {
  if (USE_MOCKS) return searchBatchesMock(filters);
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v !== "" && v != null),
  ).toString();
  return request(`/batches${query ? `?${query}` : ""}`);
}

export async function getBatchChain(batchId) {
  if (USE_MOCKS) return chainMock(batchId);
  return request(`/batches/${enc(batchId)}/chain`);
}

export async function getBatchHistory(batchId) {
  const history = USE_MOCKS
    ? await historyMock(batchId)
    : await request(`/batches/${enc(batchId)}/history`);
  rememberParticipants(history.participants);
  return history;
}

export async function verifyBatch(batchId) {
  if (USE_MOCKS) return verifyMock(batchId);
  return request(`/batches/${enc(batchId)}/verify`);
}

// True when the chain already has a batch with this ID (404 means free).
export async function isBatchIdTaken(batchId) {
  try {
    await getBatchChain(batchId);
    return true;
  } catch (err) {
    if (err.status === 404) return false;
    throw err;
  }
}

// Body: batchId, destinationAddress and the farm record fields.
export async function prepareBatch(body) {
  if (USE_MOCKS) return prepareBatchMock(body);
  return request("/batches/prepare", { method: "POST", body, auth: true });
}

// Body: txHash, batchId and the same farm record fields sent to prepare.
export async function saveBatch(body) {
  if (USE_MOCKS) return saveBatchMock(body);
  return request("/batches", { method: "POST", body, auth: true });
}

// Body: batchId and the receipt fields for the receiving stage. The caller
// must be the batch's pending target.
export async function prepareReceipt(body) {
  if (USE_MOCKS) return prepareReceiptMock(body);
  return request("/batches/prepare-receipt", {
    method: "POST",
    body,
    auth: true,
  });
}
