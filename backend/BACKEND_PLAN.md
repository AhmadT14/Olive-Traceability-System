# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Attachment hashes.** Partly done. Every record accepts `attachments: [{ name, sha256 }]` (up to 10, `sha256` as 64 hex characters), and the list is part of the hashed record, so the file hashes go on chain with it. Still to do: `/verify` recomputes the hash of each stored file and reports a mismatch. Suggested, not decided: the prepare routes refuse a hash whose file is not stored. Both need the attachment storage from the DB track, with a lookup of the file bytes by `sha256`.

## DB track

- Remove the unused event index. Contract events are now read straight from the chain, so nothing uses `chain_events`, `chain_sync_state`, `chainEvent.repository.js` or the matching tests in `db5-repositories.test.js` any more. Drop the tables in a migration and delete the repository.
- **Attachment storage.** Not started. An upload route with size and type limits for lab reports, photos and certificates, stored in the database or an object store, and downloaded by hash. Needed before the Chain track's attachment hashes.
- **Search and filters.** Not started. `GET /batches?query=` for the admin and the consumer page, by id, farm name, olive type, harvest date and stage, with paging. Backed by the saved farm records; the current stage comes from the chain reader.
- **Reservation deadline in the job view.** Not started. The job board shows each reservation's deadline. Waits for the Chain track's reservation deadline.
- **Reserved job by batch id.** Not started. A `transporterJob.repository.js` lookup of the reserved job of a batch (for example `findReservedByBatchId(batchId)`), so the Chain track's release by batch id can find the job.
- **List of reserved jobs.** Not started. A `transporterJob.repository.js` function that lists every job with `status = 'reserved'` (for example `listReserved()`, returning `id`, `batchId` and `transporter`), so the Chain track's reconciler can free expired reservations.
- **Database health and metrics.** Not started. `/health` also reports database reachability, with `503` when it is down. `/metrics` for Prometheus with requests by route and status. The routes exist (`src/api/routes/health.routes.js`, built by the Chain track): add a `database` entry to `HEALTH_CHECKS` returning `{ ok, … }`, and register the request metrics on the `registry` in `src/metrics.js` (`prom-client`).
