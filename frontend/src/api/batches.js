import { queryOf, request } from "./client";
import { USE_MOCKS } from "./config";
import {
  chainMock,
  historyMock,
  verifyMock,
  verifyBatchesMock,
  prepareBatchMock,
  saveBatchMock,
  prepareReceiptMock,
  searchBatchesMock,
} from "../mocks/batches";
import { rememberParticipants } from "./participants";

const enc = encodeURIComponent;

// The lookup routes are public. The token goes along when there is one: a
// signed-in participant gets no CAPTCHA and an answer that is never from the
// backend's 30 second cache, so a step just saved shows at once (API.md).
const LOOKUP = { auth: true };

// Batch search, newest first: { batches: [{ batchId, farmer: { address,
// name }, oliveType, harvestDate, quantity, stage, status, recordedAt }] }.
// Filters, all optional: query (part of the batch id, olive type or farm
// name), stage, harvestFrom and harvestTo (YYYY-MM-DD, inclusive). Only
// batches whose farm record was saved are listed. `limit` and `offset` page
// it.
export async function searchBatches(filters = {}) {
  if (USE_MOCKS) return searchBatchesMock(filters);
  return request(`/batches${queryOf(filters)}`);
}

export async function getBatchChain(batchId) {
  if (USE_MOCKS) return chainMock(batchId);
  return request(`/batches/${enc(batchId)}/chain`, LOOKUP);
}

export async function getBatchHistory(batchId) {
  const history = USE_MOCKS
    ? await historyMock(batchId)
    : await request(`/batches/${enc(batchId)}/history`, LOOKUP);
  rememberParticipants(history.participants);
  return history;
}

export async function verifyBatch(batchId) {
  if (USE_MOCKS) return verifyMock(batchId);
  return request(`/batches/${enc(batchId)}/verify`, LOOKUP);
}

// The overall integrity of several batches: [{ batchId, integrityStatus }].
// The route takes 50 at a time.
export async function verifyBatches(batchIds) {
  if (USE_MOCKS) return (await verifyBatchesMock(batchIds)).results;
  const results = [];
  for (let i = 0; i < batchIds.length; i += 50) {
    const answer = await request("/batches/verify", {
      ...LOOKUP,
      method: "POST",
      body: { batchIds: batchIds.slice(i, i + 50) },
    });
    results.push(...answer.results);
  }
  return results;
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
