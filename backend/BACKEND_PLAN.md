# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Attachment hashes.** Partly done. Every record accepts `attachments: [{ name, sha256 }]` (up to 10, `sha256` as 64 hex characters), and the list is part of the hashed record, so the file hashes go on chain with it. Still to do: `/verify` recomputes the hash of each stored file and reports a mismatch. Suggested, not decided: the prepare routes refuse a hash whose file is not stored. Both can use the DB track's file storage now (`f3c6331`): `findBySha256(sha256)` in `attachment.repository.js` returns the stored row with `bytes`.
- **Switch to the new reservation lookups.** Found by Basil on 2026-11-25. `findReservedByBatchId(batchId)` and `listReserved()` exist in `transporterJob.repository.js` (`f3c6331`), so `findJobOfBatch` in `reservation.service.js` and `listReservedJobs` in `reservationSweep.service.js` (one query per participant today) can use them.
- **Stale e2e check.** Found by Basil on 2026-11-25: "a reserved job cannot be reserved again (409)" fails because `findReservableJob` now accepts a reserved job (to take over expired reservations), so the chain check answers first with `batch not listed for pickup` (still `409`). `scripts/e2e.js` still expects `job is not available`. Every other check (55) passes.

## DB track

No item in progress.
