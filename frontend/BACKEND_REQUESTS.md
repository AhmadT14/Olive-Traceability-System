# Requests from the frontend

What the frontend still needs from the backend, sorted by priority.
Last updated: 2026-12-16, after the backend and contract update on main
(28769e0), tried on a rebuilt backend with an empty database. Checked in full
against the backend code on 2026-12-14 (9499344).

Priority:

- **High**: needed for the demo or before the site goes public. Nothing is
  open here right now.
- **Medium**: needed for a planned feature; the frontend works around it until then.
- **Low**: a fix or a nice-to-have; nothing breaks without it.

Every item below has a mock or workaround in the frontend, so none of them
stops current work.

See also [BUSINESS_DETAILS.md](BUSINESS_DETAILS.md): every profile field with
what to write in it, in English and Arabic.

Who owns what:

- **Database and API:** records, batch and job lists, profiles, statistics.
- **Smart contract and chain:** the contract and events, plus everything
  about the wallet, MetaMask, JWT, login and signup (participant
  registration).

## Database and API

### Low: the "other" texts in `GET /admin/delays`

- **Now:** each delay has `delayReason` and `delayLocation`, but not the text
  the transporter wrote when either is `other` (`delay_reason_other`,
  `delay_location_other` in the record). The admin's delays page can only
  show "Other". The batch page reads the record and shows the text.
- **Ask:** add `delayReasonOther` and `delayLocationOther` to each item
  (`null` when they do not apply), like `delayPlace`.
- **Frontend:** shows the text in place of "Other" as soon as they are there.
- **Needed by:** no phase (added 2026-12-16).

### Low (optional): more statistics

- **Now:** the frontend computes the charts on the client from
  `/me/batches/created`, `/me/batches/received`, `/transporter-jobs` and
  `/admin/participants`.
- **Ask:** nothing for now. If the lists grow large, server side totals per
  month (batches and kilograms or litres) would replace the client counting.
- **Needed by:** no phase.

## Smart contract and chain

### Medium: review BUSINESS_DETAILS.md (both owners)

- **Now:** [BUSINESS_DETAILS.md](BUSINESS_DETAILS.md) lists every profile
  field (shared and per role) with its label and what to write in it, in
  English and Arabic, written by the frontend. Updated 2026-12-16: the
  name keys are gone from it, like from the backend. The database
  owner's review was sent on 2026-12-14 (noted in the history of
  `backend/BACKEND_PLAN.md`) but has not reached the frontend yet; there is
  nothing from the chain owner.
- **Ask:** both owners read it, the database and API owner and the chain owner
  (signup and participant registration fill these fields), and send their
  corrections where a description differs from what the backend expects, or
  say that it is right as it is.
- **Frontend:** once agreed, shows each description as the hint under its
  field in Settings, signup and the admin's register.
- **Needed by:** the demo (clear forms for new participants).

### Low: the admin line in the root README

- **Now:** the role table in `README.md` says the admin "Registers
  participants, reviews role applications and revokes roles". Since the
  contract update of 2026-12-16 the owner also adds and removes admins, and
  an admin can step down; the frontend has an Admins page for it.
- **Ask:** add that to the Admin row (the frontend does not edit the root
  README).
- **Needed by:** no phase (added 2026-12-16).

## On the frontend side

Mostly our own work; kept here because it belongs with the rate limits and the
CAPTCHA.

- **Done: nginx (`frontend/nginx.conf`)**, per IP: 10 requests a second on
  `/api/` (burst 60), 5 a second on the public lookups (burst 30), 40 open
  requests at once, and slow clients are closed after 10 seconds. Over a limit
  the answer is 429 `TOO_MANY_REQUESTS`, like the backend's own.
- **Before going public: real hCaptcha keys.** The wiring is done: set
  `VITE_HCAPTCHA_SITE_KEY` (read when the frontend image is built) and
  `HCAPTCHA_SECRET` (backend only) in `.env`. What is missing is the keys of
  the real domain; until then the site uses hCaptcha's public test key.
- **Before going public, whole team:** a service such as Cloudflare in front
  of the server, with only its addresses allowed through, and an alert on
  spikes of 429 (the backend's `http_requests_total` metric already counts
  answers by status). Behind such a service nginx has to read the visitor's
  address from its header (`set_real_ip_from`, `real_ip_header`), or everyone
  counts as one address.

## Done

Closed and already used by the frontend.

Merged from main on 2026-12-14 (9499344), tried on the real backend the same
day:

- MetaMask no longer hangs after `docker compose down -v`: `scripts/seed.sh`
  raises the nonce of the admin and the seven role accounts above anything
  MetaMask remembers
- `null` for both coordinates in `confirm-role-change` removes a stored map
  point; the admin's register form sends it when the point is removed there
- `docker-compose.yml` passes `VITE_HCAPTCHA_SITE_KEY` to the frontend build,
  and `frontend/Dockerfile` takes it

Merged from main on 2026-12-13 (bcd8b19 to c083528), tried on the real backend
the same day:

- the farm's map point, every "other" text and `packaging_type` are part of the
  record hash when set (0c25a1f), so every value on /trace is checked. Records
  saved with these fields before the change show a mismatch
- no CAPTCHA for signed-in participants (595f63b); the frontend sends the token
  on the lookup routes
- `/verify` and `/history` are cached for 30 seconds for visitors, never for
  signed-in participants; chain calls time out after 10 seconds (72b7e35)
- `latitude` and `longitude` in signup and the admin's registration, kept on
  approval (faee6d1); both forms send them, and the admin sees the point in the
  review
- seed-demo.js sends category codes (fc177d5, c083528); run on an empty
  database: all 27 demo batches in about 5 minutes, and a second run skips what
  is there. `docker compose down -v` is safe for the demo data again

Merged from main on 2026-12-13 (5de5a3a):

- one farm place field: `location` is free text with an optional map point in
  `latitude` and `longitude`; `location_name` and the governorate codes are
  gone
- a general limit of 300 requests a minute per IP on every route except
  `/health` and `/metrics`, with 429 `TOO_MANY_REQUESTS` and `Retry-After`
- a CAPTCHA on the public lookups after 3 different batches a minute
  (`CAPTCHA_REQUIRED`, `CAPTCHA_UNAVAILABLE`); off while `HCAPTCHA_SECRET` is
  empty
- limits on work per request: at most 50 batches in `POST /batches/verify`
  and `limit` up to 100 in the paged lists (both were there already)

Merged from main on 2026-12-12 (a03710c, 20d3684):

- `GET /categories` with codes, English and Arabic labels and `otherField`;
  the category fields take codes only (422 otherwise)
- `latitude` and `longitude` in farm records and in `PATCH /me/profile`
- a postal address in every seeded profile; `seed-db.js` also fills it in for
  profiles saved without one

Merged from main on 2026-12-09:

- a `code` with every error (`api/errors.js` maps codes to ready sentences;
  the English text is kept only for the mocks)
- `quantityWarnings` from prepare-claim, prepare-handover and prepare-receipt
  (the user sees them before MetaMask and can sign anyway or change the
  quantity)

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

- reservation expiry uses the latest block's time, not the server clock
  (commit a54d4d1, 2026-12-09)
- Closed by the backend update of 2026-11-30: `total` in the paged lists (all
  but the role changes) and a `query` filter on `GET /admin/participants` and
  `GET /me/batches/received`. Not used yet: the frontend still loads these
  short lists whole.
- Closed by the backend update of 2026-11-25: release by batch id
  (`POST /batches/:id/prepare-release`, `DELETE /batches/:id/reservation`),
  used by the farmer and facility release page since Phase 10.5b; the old
  "no pagination" sentence removed from API.md. Removed again by the update
  of 2026-12-16: only the transporter who holds a reservation can release
  it, so the frontend dropped that page.
- Closed by the backend update of 2026-11-14, all used since Phase 10.5b:
  - completed jobs: `GET /transporter-jobs?mine=true&status=completed`
  - `quantity` and `olive_type` in `GET /me/batches/created`
  - `GET /me/batches/received` (shape `{ batchId, txHash, receivedAt,
quantityReceived }`, not the proposed `receivedBlock`)
  - `GET /admin/stats/batches`
  - `outgoingDetails` for farm, exporter and importer listings
  - CORS (`CORS_ORIGIN`)
  - profile `details` keys listed in API.md, camelCase is final
  - name keys in `details` (answered): optional, no route uses them.
    Removed by the backend on 2026-12-16; `name` is the only name, and the
    frontend no longer asks for them.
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
