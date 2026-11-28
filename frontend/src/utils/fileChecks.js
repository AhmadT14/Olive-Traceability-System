// From a GET /batches/:id/verify answer: transaction hash (lower case) to a
// Map of file sha256 to its status ("verified", "mismatch" or "missing").
export function fileChecksOf(verification) {
  const byTx = new Map();
  for (const e of (verification && verification.events) || []) {
    byTx.set(
      e.txHash.toLowerCase(),
      new Map(
        (e.attachments || []).map((f) => [
          String(f.sha256).toLowerCase(),
          f.status,
        ]),
      ),
    );
  }
  return byTx;
}
