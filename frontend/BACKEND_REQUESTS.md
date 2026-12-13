# Requests from the frontend

What the frontend still needs from the backend, sorted by priority.
Last updated: 2026-12-13, checked against the backend code on main (e9f2e8e).

Priority:

- **High**: needed for the demo or before the site goes public. No frontend
  phase is blocked right now.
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

### High: hash the farm place, the "other" texts and the packaging type

- **Now:** these record fields are saved and shown but are not in
  `backend/src/hashing/fields.js`, so `/verify` does not cover them. A change
  to them in the database would still show as Verified on /trace:
  - farm: `latitude`, `longitude`, `olive_type_other`,
    `cultivation_method_other`, `irrigation_method_other`,
    `harvesting_method_other`
  - mill listing: `packaging_type`, `packaging_type_other`,
    `extraction_method_other`
  - transport delivery: `delay_reason_other`, `delay_location_other`
- **Ask:** add them to the hashing, only when set, so records without them
  keep their hash. The two delay texts need a group of their own: added to
  the existing delay group, they would change the hash of every saved delayed
  delivery.
- **Watch out:** records saved with these fields before the change will fail
  `/verify` after it, so it should land before the final demo data is made.
- **Frontend:** nothing to change; it sends the same values to prepare and
  save already.
- **Needed by:** the demo (the consumer page says every shown value is
  checked).

### High: seed-demo.js still sends free text

- **Now:** the category fields take codes only (a03710c), but
  `backend/scripts/seed-demo.js` still sends the old text, for example
  `olive_type` "Nabali", `cultivation_method` "traditional rain-fed",
  `olive_quality` "A", `extraction_method` "two-phase cold extraction",
  `oil_quality` "extra virgin", `packaging_condition` "sealed" and
  `delay_location` "Huwwara". The Arabic batches translate these values too.
  After the next `docker compose down -v` the demo seed gets 422 and the demo
  batches are gone.
- **Ask:** send codes from `/categories`, in the Arabic batches as well.
  `location` can stay as it is: it is free text again since 5de5a3a.
- **Frontend:** nothing to change.
- **Needed by:** the demo. Until then nobody should run
  `docker compose down -v`.

### High: no CAPTCHA for signed-in users

- **Now:** the CAPTCHA check on `/batches/:id/chain`, `/history`,
  `/verify`, `POST /batches/verify` and `/participants/:address/profile`
  counts everyone, signed in or not. The app uses the same routes after
  sign-in: the admin's Batches page checks every batch in one `POST
/batches/verify`, and facility names come from the profile route. Once
  `HCAPTCHA_SECRET` is set, the admin gets the check about once a minute, and
  a transporter or facility gets it while working.
- **Ask:** skip the CAPTCHA (not the general rate limit) when the request
  has a valid Bearer token.
- **Frontend:** shows the check on any page today, so nothing is blocked. It
  will send the token on these routes once the backend skips the check for it.
- **Needed by:** the day `HCAPTCHA_SECRET` is set.

### High: cache the heavy public answers and time out chain calls (DDoS)

- **Now:** each public lookup is computed again every time (chain reads,
  database, hashing), and calls to the chain have no time limit of their own
  outside the startup and health checks.
- **Ask:**
  - **Cache:** `/verify` and `/history` of a batch change only when a new
    event or record is saved, so keep them in Redis until then; a flood on one
    batch then costs one computation.
  - **Timeouts** on chain calls, so slow ones cannot pile up.
- **Frontend:** nothing to change; it already shows 429 as "Too many
  attempts in a short time". The nginx part is ours, see
  [On the frontend side](#on-the-frontend-side).
- **Needed by:** the site going public.

### Low: map point in signup and the admin's registration

- **Now:** only `PATCH /me/profile` takes `latitude` and
  `longitude`. The signup application and the admin's `profile` in
  register drop them, so a new participant picks the place on the map but
  only its name is kept; the point has to be set again in Settings.
- **Ask:** accept the same `latitude` and `longitude` in the application
  and register profiles, and keep them when the role is approved.
- **Frontend:** sends only the name there for now; then it sends the point
  like Settings.
- **Needed by:** nothing blocked.

### Low (optional): more statistics

- **Now:** the frontend computes the charts on the client from
  `/me/batches/created`, `/me/batches/received`, `/transporter-jobs` and
  `/admin/participants`.
- **Ask:** nothing for now. If the lists grow large, server side totals per
  month (batches and kilograms or litres) would replace the client counting.
- **Needed by:** no phase.

## Smart contract and chain

### Medium: review BUSINESS_DETAILS.md (chain owner)

- **Now:** [BUSINESS_DETAILS.md](BUSINESS_DETAILS.md) lists every profile
  field (shared and per role) with its label and what to write in it, in
  English and Arabic, written by the frontend. The database and API owner has
  reviewed it (noted in `backend/BACKEND_PLAN.md`); the chain owner has not.
- **Ask:** the chain owner reads it too, because signup and participant
  registration fill these fields, and corrects the descriptions where they
  differ from what the backend expects.
- **Frontend:** once agreed, shows each description as the hint under its
  field in Settings, signup and the admin's register.
- **Needed by:** the demo (clear forms for new participants).

## On the frontend side

Not requests to the backend; kept here because they belong to the DDoS
protection above.

- **Done: nginx (`frontend/nginx.conf`)**, per IP: 10 requests a second on
  `/api/` (burst 60), 5 a second on the public lookups (burst 30), 40 open
  requests at once, and slow clients are closed after 10 seconds. Over a limit
  the answer is 429 `TOO_MANY_REQUESTS`, like the backend's own.
- **Before going public, whole team:** a service such as Cloudflare in front
  of the server, with only its addresses allowed through, and an alert on
  spikes of 429 (the backend's `http_requests_total` metric already counts
  answers by status). Behind such a service nginx has to read the visitor's
  address from its header (`set_real_ip_from`, `real_ip_header`), or everyone
  counts as one address.

## Done

Closed and already used by the frontend.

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
- BUSINESS_DETAILS.md reviewed by the database and API owner (2026-12-13)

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
