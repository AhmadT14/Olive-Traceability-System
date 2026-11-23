# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Shared sign-out store.** Known limit. `POST /auth/logout` and `POST /admin/participants/:address/sign-out` keep their sign-outs in the backend's memory for 24 hours, like the nonce store, so a restart forgets them and several instances do not share them. Move both stores to a shared store (the database or Redis) if the backend ever runs more than one instance.
- **Reservation deadline on chain.** Partly done. The contract part is done: a reservation lasts `RESERVATION_TTL` (48 hours, so olives reach the mill within two days of pickup). `reservedUntil` is public and in `BatchReserved`. Once the deadline has passed, `claimBatch` refuses, anyone may call `releaseBatch`, and another transporter may reserve the batch straight away (`reserveBatch` then emits `ReservationReleased` before `BatchReserved`). No transaction is needed to free an expired batch. Needs a redeploy (`docker compose down -v`). The backend deadline is done too: `getBatch` reports an expired reservation as `Listed`, every batch state carries `reservedUntil`, `prepare-reserve` returns the expected deadline, and reserving a job whose reservation expired frees the old one and saves the new one together. Still to do:
  - Reconciler sweep: on each run, free every job the database calls `reserved` whose batch the chain shows as `Listed` (expired, or a release that was never confirmed), so it is back on the job board. Needs the reserved job list from the DB track.
  - Release by batch id: `POST /batches/:id/prepare-release` and `DELETE /batches/:id/reservation`, because the farmer or facility that listed a batch has no way to find its job id (frontend request, Phase 10.5a). Needs the job lookup from the DB track.
- **Attachment hashes.** Not started. The record gains `attachments: [{ name, sha256 }]` inside the hashed fields, so the file hashes go on chain with the record. `/verify` recomputes the hash of each stored file and reports a mismatch. Needs the attachment storage from the DB track.

## DB track

- Remove the unused event index. Contract events are now read straight from the chain, so nothing uses `chain_events`, `chain_sync_state`, `chainEvent.repository.js` or the matching tests in `db5-repositories.test.js` any more. Drop the tables in a migration and delete the repository.
- **Attachment storage.** Not started. An upload route with size and type limits for lab reports, photos and certificates, stored in the database or an object store, and downloaded by hash. Needed before the Chain track's attachment hashes.
- **Search and filters.** Not started. `GET /batches?query=` for the admin and the consumer page, by id, farm name, olive type, harvest date and stage, with paging. Backed by the saved farm records; the current stage comes from the chain reader.
- **Reservation deadline in the job view.** Not started. The job board shows each reservation's deadline. Waits for the Chain track's reservation deadline.
- **Reserved job by batch id.** Not started. A `transporterJob.repository.js` lookup of the reserved job of a batch (for example `findReservedByBatchId(batchId)`), so the Chain track's release by batch id can find the job.
- **List of reserved jobs.** Not started. A `transporterJob.repository.js` function that lists every job with `status = 'reserved'` (for example `listReserved()`, returning `id`, `batchId` and `transporter`), so the Chain track's reconciler can free expired reservations.
- **Database health and metrics.** Not started. `/health` also reports database reachability, with `503` when it is down. `/metrics` for Prometheus with requests by route and status. The routes exist (`src/api/routes/health.routes.js`, built by the Chain track): add a `database` entry to `HEALTH_CHECKS` returning `{ ok, … }`, and register the request metrics on the `registry` in `src/metrics.js` (`prom-client`).
