# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Shared sign-out store.** Known limit. `POST /auth/logout` and `POST /admin/participants/:address/sign-out` keep their sign-outs in the backend's memory for 24 hours, like the nonce store, so a restart forgets them and several instances do not share them. Move both stores to a shared store (the database or Redis) if the backend ever runs more than one instance.
- **Quantity checks in verification.** Not started. `/verify` compares quantities along the journey, per leg: picked up ≤ listed, delivered ≈ picked up, received ≈ delivered. A difference is reported as a `quantity_mismatch` warning with the two values and never blocks a save. Update `API.md`.
- **Reservation deadline on chain.** Partly done. The contract part is done: a reservation lasts `RESERVATION_TTL` (48 hours, so olives reach the mill within two days of pickup). `reservedUntil` is public and in `BatchReserved`. Once the deadline has passed, `claimBatch` refuses, anyone may call `releaseBatch`, and another transporter may reserve the batch straight away (`reserveBatch` then emits `ReservationReleased` before `BatchReserved`). No transaction is needed to free an expired batch. Needs a redeploy (`docker compose down -v`). Still to do:
  - Backend deadline: `getBatch` reads `reservedUntil` and reports an expired reservation as `Listed`. `/batches/:id/chain`, `prepare-reserve` and the reserve confirmation return the deadline, and the reconciler frees expired jobs in the database. Update `API.md`.
  - Release by batch id: `POST /batches/:id/prepare-release` and `DELETE /batches/:id/reservation`, because the farmer or facility that listed a batch has no way to find its job id (frontend request, Phase 10.5a). Needs the job lookup from the DB track.
- **API port behind nginx.** Not started. `docker-compose.yml` publishes the backend on port 3000 while `TRUST_PROXY=1`, so a client that skips nginx can send its own `X-Forwarded-For` and get around the sign-in rate limit. Bind the port to `127.0.0.1` (or stop publishing it) and note it in `API.md` (frontend request, deployment only).
- **Attachment hashes.** Not started. The record gains `attachments: [{ name, sha256 }]` inside the hashed fields, so the file hashes go on chain with the record. `/verify` recomputes the hash of each stored file and reports a mismatch. Needs the attachment storage from the DB track.
- **Audit entries for role changes.** Not started. Registering or revoking a wallet and changing its roles writes an entry to the admin audit log (who, what, which wallet, when). Needs the audit log from the DB track.
- **Chain health and metrics.** Not started. `/health` also reports the chain head, RPC reachability and the reconciler's last run, with `503` when any is down. `/metrics` adds chain read latency and reconciler counts. Shares the `/health` and `/metrics` routes with the DB track.

## DB track

- Remove the unused event index. Contract events are now read straight from the chain, so nothing uses `chain_events`, `chain_sync_state`, `chainEvent.repository.js` or the matching tests in `db5-repositories.test.js` any more. Drop the tables in a migration and delete the repository.
- **Admin audit log** (found by Ahmad). Not started. A table and repository for audit entries (who, action, target, when), entries for approving or rejecting applications, and `GET /admin/audit`, newest first, with paging. The Chain track writes the role change entries through the same repository.
- **Attachment storage** (found by Ahmad). Not started. An upload route with size and type limits for lab reports, photos and certificates, stored in the database or an object store, and downloaded by hash. Needed before the Chain track's attachment hashes.
- **Search and filters**. Not started. `GET /batches?query=` for the admin and the consumer page, by id, farm name, olive type, harvest date and stage, with paging. Backed by the saved farm records; the current stage comes from the chain reader.
- **Reservation deadline in the job view** (found by Ahmad). Not started. The job board shows each reservation's deadline. Waits for the Chain track's reservation deadline.
- **Reserved job by batch id** (found by Ahmad). Not started. A `transporterJob.repository.js` lookup of the reserved job of a batch (for example `findReservedByBatchId(batchId)`), so the Chain track's release by batch id can find the job.
- **Database health and metrics** (found by Ahmad). Not started. `/health` also reports database reachability, with `503` when it is down. `/metrics` for Prometheus with requests by route and status. Shares the `/health` and `/metrics` routes with the Chain track.
