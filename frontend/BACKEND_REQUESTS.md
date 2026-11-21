# Requests from the frontend

What the frontend still needs from the backend, sorted by priority.
Last updated: 2026-11-21.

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

### Medium: the job id for the facility that listed a reserved batch

- **Now:** `POST /transporter-jobs/:id/prepare-release` takes the job id,
  and the farmer or facility that listed the batch may release it. But that
  caller cannot find the id: `GET /transporter-jobs` is for transporters only,
  and the `GET /me/batches` and `GET /me/batches/created` items have no job id.
- **Ask:** add the open job's `jobId` to the items of `listedByMe` in
  `GET /me/batches` and of `GET /me/batches/created` (`null` when there is no
  open job), or let the release routes take a batch id. Your choice.
- **Why:** a reservation does not expire, so if the transporter never comes,
  the lister must release it. The farmer page and the facility inbox have a
  "Release reservation" link (Phase 10.5a). On the real API the page says to
  ask the transporter to release it.
- **Needed by:** Phase 10.5a (built on a mock: `getReservedJobId` in
  `src/api/transporter.js`).

### Low: API.md says both "paging" and "no pagination"

- **Now:** the top of API.md describes `limit` and `offset` paging, but the
  notes at the end still say "The API currently has no pagination".
- **Ask:** remove the old sentence at the end.
- **Needed by:** no phase. Documentation only.

### Low (optional): more statistics

- **Now:** the frontend computes the charts on the client from
  `/me/batches/created`, `/me/batches/received`, `/transporter-jobs` and
  `/admin/participants`.
- **Ask:** nothing for now. If the lists grow large, server side totals per
  month (batches and kilograms or litres) would replace the client counting.
- **Needed by:** no phase.

## Smart contract and chain

### Low: the API port is open next to nginx while `TRUST_PROXY=1`

- **Now:** `docker-compose.yml` sets `TRUST_PROXY: "1"` and also publishes the
  backend on port 3000. A client that calls `localhost:3000` directly, not
  through nginx, can send its own `X-Forwarded-For` and get a fresh sign-in
  limit each time. API.md says to trust a proxy only when clients cannot
  bypass it.
- **Ask:** for a real deployment, do not publish port 3000 (or bind it to
  `127.0.0.1`), so only nginx reaches the API.
- **Why:** keeps the sign-in rate limit working.
- **Needed by:** deployment, not a phase. It does not affect the demo.

## Done

Closed and already used by the frontend.

Smart contract and chain:

- `isAdmin` and `expiresAt` in login and `/auth/me`
- `args.batchId` in `/history` is now the `0x...` topic hash (commit 7c965b3)
- registering a second role keeps the saved profile `details`

Database and API:

- Closed by the backend update of 2026-11-14. The frontend still uses mocks
  for the first four and switches in Phase 10.5b:
  - completed jobs: `GET /transporter-jobs?mine=true&status=completed`
  - `quantity` and `olive_type` in `GET /me/batches/created`
  - `GET /me/batches/received` (shape `{ batchId, txHash, receivedAt,
    quantityReceived }`, not the proposed `receivedBlock`)
  - `GET /admin/stats/batches`
  - `outgoingDetails` for farm, exporter and importer listings
  - CORS (`CORS_ORIGIN`)
  - profile `details` keys listed in API.md, camelCase is final
  - name keys in `details` (answered): optional, no route uses them, a client
    may leave them out. The frontend can hide them in Settings.
  - sign-in rate limit behind nginx: `TRUST_PROXY=1` in Docker. The frontend
    nginx must now send `X-Forwarded-For` (frontend task).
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
