import { blockTimeToIso, newestFirst } from "./eventOrder.js";

// Joins BatchCreated events with their DB records by tx hash, newest first.
export function matchCreatedBatches(events, records) {
  const recordsByTx = new Map(
    records.map((record) => [record.eventTxHash.toLowerCase(), record]),
  );

  return events
    .flatMap((event) => {
      const record = recordsByTx.get(event.txHash.toLowerCase());
      if (!record) return [];
      const harvestDate = record.details?.harvest_date;
      return [
        {
          batchId: record.batchId,
          createdBlock: event.blockNumber,
          createdAt: blockTimeToIso(event.timestamp),
          harvestDate:
            typeof harvestDate === "string" && harvestDate ? harvestDate : null,
        },
      ];
    })
    .sort(newestFirst("createdBlock"));
}
