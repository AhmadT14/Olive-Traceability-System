# Requests from the frontend

What the frontend still needs from the backend, sorted by priority.
Last updated: 2026-12-08 (after merging main).

Priority:
- **High**: blocks a frontend phase. Nothing is blocked right now.
- **Medium**: needed for a planned feature; the frontend works around it until then.
- **Low**: a fix or a nice-to-have; nothing breaks without it.

Every item below has a mock or workaround in the frontend, so none of them
stops current work.

Who owns what:
- **Database and API:** records, batch and job lists, profiles, statistics.
- **Smart contract and chain:** the contract and events, plus everything
  about the wallet, MetaMask, JWT, login and signup (participant
  registration).

## Database and API

### Medium: a code with every error

- **Now:** errors come as `{ "error": "<English text>", details }`. To show
  a ready sentence in Arabic and English, the frontend matches the exact
  English text of every error listed in API.md (`api/errors.js`). A changed
  or new text falls back to a general sentence such as "The server had a
  problem".
- **Ask:** add a stable `code` next to the text, for example
  `{ "error": "job is not available", "code": "JOB_NOT_AVAILABLE" }`, and
  list the codes in API.md. Keep `error` as it is, so nothing breaks.
- **Frontend:** `api/errors.js` then maps codes instead of texts; the
  sentences in `i18n/locales` stay the same.
- **Needed by:** Phase 11 (Arabic for the whole app). It works without it.

### Low: decide reservation expiry by the chain's clock

- **Now:** `backend/src/chain/reservations.js` compares `reservedUntil` with
  the server's clock (`Date.now()`), while the contract uses the block time.
  When Anvil's clock is not the real time (it was 29 hours behind once, and a
  test moved it 48 hours ahead), the API still reports `Reserved` for a
  reservation the contract already treats as expired, the job does not come
  back on the board, and the farmer still sees "Reserved until".
- **Ask:** compare with the latest block's timestamp instead.
- **Frontend:** nothing to change; it shows what the API reports.
- **Needed by:** the demo, if the clock drifts again.

### Low (optional): more statistics

- **Now:** the frontend computes the charts on the client from
  `/me/batches/created`, `/me/batches/received`, `/transporter-jobs` and
  `/admin/participants`.
- **Ask:** nothing for now. If the lists grow large, server side totals per
  month (batches and kilograms or litres) would replace the client counting.
- **Needed by:** no phase.

## Smart contract and chain

Nothing open.

## Done

Closed and already used by the frontend.

Merged from main on 2026-12-08 (frontend follow-ups done the same day):

- `attachments` in batch records again, with per-file `status` and
  `missingRecords` in `/verify` (the batch page lists hashed steps with no
  saved record)
- `detailsType` in `/me/batches/received`, with a `detailsType` filter (the
  facility overview and history ask for their own role only)
- the licence certificate is kept through approval, and an optional
  `licenseCertificate` on the admin's registration (added to the register
  form)
- a transporter can no longer list a batch it is carrying (contract)
- the example batch `NAB-2026-7K3Q` is in the demo data
- batch IDs must have the form `NAB-2026-7K3Q`; small letters and spaces are
  accepted (the frontend also turns typed IDs into capitals)

Smart contract and chain:

- Anvil's clock is set to the real time when the stack starts (2026-11-30)
- the API port is bound to `127.0.0.1` in Docker, so only nginx reaches it
  while `TRUST_PROXY=1`
- `isAdmin` and `expiresAt` in login and `/auth/me`
- `args.batchId` in `/history` is now the `0x...` topic hash (commit 7c965b3)
- registering a second role keeps the saved profile `details`

Database and API:

- Closed by the backend update of 2026-11-30: `total` in the paged lists (all
  but the role changes) and a `query` filter on `GET /admin/participants` and
  `GET /me/batches/received`. Not used yet: the frontend still loads these
  short lists whole.
- Closed by the backend update of 2026-11-25: release by batch id
  (`POST /batches/:id/prepare-release`, `DELETE /batches/:id/reservation`),
  used by the farmer and facility release page since Phase 10.5b; the old
  "no pagination" sentence removed from API.md.
- Closed by the backend update of 2026-11-14, all used since Phase 10.5b:
  - completed jobs: `GET /transporter-jobs?mine=true&status=completed`
  - `quantity` and `olive_type` in `GET /me/batches/created`
  - `GET /me/batches/received` (shape `{ batchId, txHash, receivedAt,
    quantityReceived }`, not the proposed `receivedBlock`)
  - `GET /admin/stats/batches`
  - `outgoingDetails` for farm, exporter and importer listings
  - CORS (`CORS_ORIGIN`)
  - profile `details` keys listed in API.md, camelCase is final
  - name keys in `details` (answered): optional, no route uses them. Hidden
    in Settings.
  - sign-in rate limit behind nginx: `TRUST_PROXY=1` in Docker; the frontend
    nginx sends `X-Forwarded-For`.
- `POST /batches/prepare-listing` refuses a mill listing until its intake
  record is saved
- `GET /me/batches`, `GET /me/profile`, `PATCH /me/profile`,
  `PATCH /me/availability`
- `GET /transporter-jobs?mine=true`
- destination in `/batches/:id/chain`
- public profile `GET /participants/:address/profile`
- `GET /admin/participants`
- exporter and importer routes
- `GET /me/batches/created` (commit cf90a15)
