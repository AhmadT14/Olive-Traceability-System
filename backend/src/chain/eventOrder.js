// Converts a block timestamp in seconds to an ISO string.
export const blockTimeToIso = (timestamp) =>
  new Date(timestamp * 1000).toISOString();

// Builds a sort comparator by block number descending, then batch ID.
export const newestFirst = (blockKey) => (a, b) =>
  b[blockKey] - a[blockKey] || a.batchId.localeCompare(b.batchId);
