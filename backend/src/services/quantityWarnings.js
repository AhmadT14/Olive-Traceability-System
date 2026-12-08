import { getBatchHistory } from "../chain/reader.js";
import * as batchEventRepository from "../db/repositories/batchEvent.repository.js";
import { checkNewQuantity } from "../hashing/quantities.js";

// Compares a record about to be signed with the saved records of its leg.
export async function quantityWarningsFor(batchId, detailsType, record) {
  const [stored, history] = await Promise.all([
    batchEventRepository.findByBatchId(batchId),
    getBatchHistory(batchId),
  ]);
  const events = stored.map((event) => ({
    txHash: event.eventTxHash,
    detailsType: event.detailsType,
    details: event.details,
  }));
  return checkNewQuantity(events, history, detailsType, record);
}
