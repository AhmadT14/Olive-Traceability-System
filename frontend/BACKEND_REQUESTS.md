# Requests from the frontend

What the frontend still needs from the backend, sorted by priority.
Last updated: 2026-12-08.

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

### Medium: take `attachments` in batch records again

- **Now:** since the backend update of 2026-11-30 the prepare and save routes
  drop `attachments` without an error. A file attached to a record uploads
  fine, but it is not in the saved record, not in the hash and not in
  `/batches/:id/verify`.
- **Ask:** bring back what the backend had before that update: the optional
  `attachments` list (`[{ name, sha256 }]`, up to 10) in every record, in the
  hash, and the file statuses in `/verify`. Please also put the paragraph
  back in API.md.
- **Frontend:** the farm and facility forms still have the file field and
  send the list as before, so nothing changes here once it is back.
- **Needed by:** 10.6b (files on the transporter forms).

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

### Low: say which role received a batch

- **Now:** `GET /me/batches/received` lists every receipt of the wallet. With
  two facility roles on one wallet (for example mill and storage), the
  "received" number, its charts and the history show both together.
- **Ask:** add `detailsType` (`mill_intake`, `storage_intake`, ...) to each
  row, and an optional filter by it.
- **Workaround now:** none. A wallet with one facility role is not affected,
  also when it is a transporter as well.
- **Needed by:** no phase.

### Low: add the example batch to the demo data

- **Now:** the landing page and the search boxes show the code
  `NAB-2026-7K3Q` as an example. That batch was made by hand on 2026-12-04, so
  `docker compose down -v` removes it and the example opens "not found".
- **Ask:** add `NAB-2026-7K3Q` to `backend/scripts/seed-demo.js`: the full
  journey, farm to Green Table Market, all records verified, with no quantity
  differences.
- **Workaround now:** make the batch again after a wipe.
- **Needed by:** the demo (10g).

### Low (optional): more statistics

- **Now:** the frontend computes the charts on the client from
  `/me/batches/created`, `/me/batches/received`, `/transporter-jobs` and
  `/admin/participants`.
- **Ask:** nothing for now. If the lists grow large, server side totals per
  month (batches and kilograms or litres) would replace the client counting.
- **Needed by:** no phase.

## Smart contract and chain

### Medium: keep the licence certificate when an application is approved

- **Now:** `POST /admin/registration-applications/:id/approve` saves the
  profile without `licenseCertificate` (`approveApplication` in
  signup.service.js passes `splitProfile(application.profile).profile`, which
  leaves it out). Seen 2026-12-04 with the demo data: application 1 is
  approved and has a PDF, but that participant's `licenseCertificate` is
  `null` in `GET /me/profile` and `GET /admin/participants`.
- **Ask:** save the application's `licenseCertificate` in the profile on
  approval.
- **Workaround now:** the participant uploads the PDF again in Settings. The
  admin still sees it on the application.
- **Needed by:** the demo (10g).

### Medium: do not let a transporter list the batch it is carrying

- **Now:** `postForPickup` checks the custodian, the status `Created` and the
  role of the current stage. A wallet that is both a transporter and, for
  example, a mill passes all three while it carries a batch from a mill to a
  storage, so it can list that batch again as if it were in its own mill.
  `checkCanPostForPickup` in the backend allows it too. Found by reading the
  code on 2026-12-04, not tried on chain.
- **Ask:** also require that the batch has no destination
  (`destinations[batchId] == address(0)`): it is cleared on receipt and set
  while the batch is listed or carried.
- **Workaround now:** the frontend does not show such a batch to the facility
  role and does not open the listing form for it.
- **Needed by:** the demo, if one wallet gets two roles.

## Done

Closed and already used by the frontend.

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
