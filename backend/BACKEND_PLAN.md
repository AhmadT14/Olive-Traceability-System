# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Attachment hashes.** Partly done. Every record accepts `attachments: [{ name, sha256 }]` (up to 10, `sha256` as 64 hex characters), and the list is part of the hashed record, so the file hashes go on chain with it. Still to do: `/verify` recomputes the hash of each stored file and reports a mismatch. Suggested, not decided: the prepare routes refuse a hash whose file is not stored. Both can use the DB track's file storage now (not pushed yet): `findBySha256(sha256)` in `attachment.repository.js` returns the stored row with `bytes`.
- **Switch to the new reservation lookups.** Found by Basil on 2026-11-25. `findReservedByBatchId(batchId)` and `listReserved()` exist in `transporterJob.repository.js` (not pushed yet), so `findJobOfBatch` in `reservation.service.js` and `listReservedJobs` in `reservationSweep.service.js` (one query per participant today) can use them.
- **Stale e2e check.** Found by Basil on 2026-11-25: "a reserved job cannot be reserved again (409)" fails because `findReservableJob` now accepts a reserved job (to take over expired reservations), so the chain check answers first with `batch not listed for pickup` (still `409`). `scripts/e2e.js` still expects `job is not available`. Every other check (55) passes.

## DB track

- **Done, not pushed.** Reserved job by batch id and list of reserved jobs: `findReservedByBatchId(batchId)` and `listReserved()` in `transporterJob.repository.js`.
- **Done, not pushed.** Reservation deadline in the job view: every job has `reservedUntil`, the on-chain deadline from `getBatch` for a reserved job, `null` otherwise.
- **Done, not pushed.** Database health and metrics: `/health` has a `database` check (`select 1` within 2 seconds, in `src/db/health.js`); `/metrics` has `http_requests_total` and `http_request_duration_seconds` by method, route pattern and status (`src/api/requestMetrics.js`). Found and fixed on the way: a database restart crashed the backend (no listener for the pool's `error` event in `src/db/db.js`); it now logs, `/health` answers `503`, and it recovers when the database is back.
- **Done, not pushed.** Removed the unused event index: `chain_events` and `chain_sync_state` dropped (migration `20261125175251_drop_event_index`), `chainEvent.repository.js` and its tests deleted.
- **Done, not pushed.** Search and filters: public `GET /batches` with `query` (batch id, olive type, farm name), `stage`, `harvestFrom`, `harvestTo` and paging.
- **Done, not pushed.** Attachment storage, in PostgreSQL (migration `20261125175653_attachments`): `POST /attachments` (registered participants, PDF/PNG/JPEG/WebP checked by their first bytes, 5 MB, deduplicated by SHA-256) and public `GET /attachments/:sha256` (sandboxed download).
