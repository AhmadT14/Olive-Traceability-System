# Requests from the frontend

What the frontend still needs from the backend, sorted by priority.
Last updated: 2026-12-13.

Priority:
- **High**: blocks a frontend phase. Nothing is blocked right now.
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

### High: farm `location` back to free text, no list

- **Now (a03710c, 20d3684):** the farm record's `location` must be a
  governorate code from `/categories`, and the town goes in a separate
  `location_name`. The frontend has to show a governorate dropdown for it.
- **Ask (decided by the user, 2026-12-12):** `location` in the farm record
  is free text again (trimmed, 1 to 255 characters), like the profile's
  `location`: the backend saves exactly what is sent and does not check it
  against a list or change it. Take `location` out of `/categories` and
  drop `location_name`. Keep `latitude` and `longitude` as they are (two
  numbers, together or not at all).
- **Frontend:** then the farm form has one place field (typed, or picked on
  the map or from the device) sent in `location`, and the point in
  `latitude` and `longitude`. Until then it keeps the governorate dropdown,
  because the backend refuses anything else.
- **Needed by:** the demo; it also removes the wrong governorate guess near
  borders.

### High: hash the farm place and the "other" texts

- **Now (20d3684):** `latitude`, `longitude` (and `location_name` while it
  exists), every
  `*_other` text and `packaging_type` are saved with the record but are not
  part of the record hash, so `/verify` does not cover them. A change in the
  database to the farm's place or to an "other" olive variety would still
  show as Verified on /trace.
- **Ask:** add them to the hashing, only when set (like the delay fields),
  so records without them keep their hash.
- **Frontend:** nothing to change; it sends the same values to prepare and
  save already.
- **Needed by:** the demo (the consumer page says every shown value is
  checked).

### High: seed-demo.js still sends free text (after a03710c)

- **Now:** a03710c made the category fields codes only, but
  `backend/scripts/seed-demo.js` still sends the old text: `location`
  "Nablus", `olive_type` "Nabali", `cultivation_method` "traditional
  rain-fed", `olive_condition` "fresh", `oil_condition` "clear",
  `olive_quality` "A" and "Premium", `extraction_method` "two-phase cold
  extraction", `oil_quality` "extra virgin", and so on. After the next
  `docker compose down -v` the demo seed gets 422 and the demo data is gone.
- **Ask:** send codes from `/categories` in seed-demo.js (and check the
  other seed scripts).
- **Frontend:** nothing to change.
- **Needed by:** the demo.

### High: count public lookups and check the CAPTCHA (hCaptcha)

- **Now:** /trace asks for an hCaptcha after more than 3 batch lookups within
  a minute, but only in the browser (`features/consumer/Trace/traceLimit.js`).
  A script that calls the API directly is not stopped: every lookup reads
  the chain, the database and checks every record hash.
- **Ask:**
  - Count the public lookup requests per IP in Redis (`GET
    /batches/:id/chain`, `/history`, `/verify`, `POST /batches/verify`,
    `GET /participants/:address/profile`): more than 3 batch lookups within
    60 seconds needs a CAPTCHA.
  - Without a valid token, answer 429 with a new `code` (for example
    `CAPTCHA_REQUIRED`) at once, before any chain or database work.
  - Take the token in a request header (name your choice, for example
    `X-Captcha-Token`) and check it once with hCaptcha's `siteverify`
    (secret key on the server only); a valid token lets that IP through for
    the next minute.
  - The site key goes to the frontend as `VITE_HCAPTCHA_SITE_KEY`; the test
    pair (site key `10000000-ffff-ffff-ffff-000000000001`, secret
    `0x0000000000000000000000000000000000000000`) works on localhost.
  - Document the header, the code and the limit in API.md.
- **Frontend:** today it counts in the browser and shows the check. Then it
  shows the check when the API answers `CAPTCHA_REQUIRED` and sends the token
  in the header.
- **Needed by:** the site going public.

### High: limit floods before the backend (DDoS)

- **Now:** nothing limits how many requests reach the backend; nginx passes
  every one, and each public lookup is heavy (chain reads, database,
  hashing).
- **Ask (suggestions, the backend team picks):**
  - **nginx:** `limit_req_zone` per IP on `/api/` (for example 10 requests a
    second with a small burst), a stricter zone on the public lookup routes,
    `limit_conn` per IP, and short `client_body_timeout` and
    `client_header_timeout` so slow clients cannot hold connections.
  - **Rate limits in the app for every route,** not only sign-in: the
    existing Redis limiter on all public routes, with 429 and a
    `Retry-After` header.
  - **Cache the heavy answers:** `/verify` and `/history` of a batch change
    only when a new event is saved, so keep them in Redis until then; a
    flood on one batch then costs one computation.
  - **Limits on work per request:** a maximum list size for `POST
    /batches/verify`, timeouts on chain calls, and a cap on paged `limit`.
  - **In front of the server when it goes public:** a service such as
    Cloudflare (free plan) that absorbs floods before they reach nginx, and
    only Cloudflare's addresses allowed to reach the server.
  - **Watch it:** log 429s per IP and alert on spikes.
- **Frontend:** nothing to change; it already shows 429 as "Too many
  attempts in a short time".
- **Needed by:** the site going public.

### Medium: review BUSINESS_DETAILS.md (both owners)

- **Now:** [BUSINESS_DETAILS.md](BUSINESS_DETAILS.md) lists every profile
  field (shared and per role) with its label and what to write in it, in
  English and Arabic, written by the frontend. Nobody from the backend has
  checked it.
- **Ask:** both backend owners, the database and API owner and the chain
  owner (signup and participant registration), read it and review it:
  correct the descriptions where they differ from what the backend expects.
- **Frontend:** once agreed, shows each description as the hint under its
  field in Settings, signup and the admin's register.
- **Needed by:** the demo (clear forms for new participants).

### Low: map point in signup and the admin's registration

- **Now (20d3684):** only `PATCH /me/profile` takes `latitude` and
  `longitude`. The signup application and the admin's `profile` in
  register drop them, so a new participant picks the place on the map but
  only its name is kept; the point has to be set again in Settings.
- **Ask:** accept the same `latitude` and `longitude` in the application
  and register profiles, and keep them when the role is approved.
- **Frontend:** sends only the name there for now; then it sends the point
  like Settings.
- **Needed by:** nothing blocked.

### Low: postal address in the seeded profiles

- **Now:** the seeded participants (mill, transporter, storage, exporter,
  importer, retailer, and the farmer before a test filled it on 2026-12-12)
  have no `address`. API.md makes it required, so Settings will not save
  any change until the user writes one.
- **Ask:** add a postal address to every profile in the seed scripts.
- **Frontend:** nothing to change.
- **Needed by:** the demo (changing the location in Settings).

### Low (optional): more statistics

- **Now:** the frontend computes the charts on the client from
  `/me/batches/created`, `/me/batches/received`, `/transporter-jobs` and
  `/admin/participants`.
- **Ask:** nothing for now. If the lists grow large, server side totals per
  month (batches and kilograms or litres) would replace the client counting.
- **Needed by:** no phase.

## Smart contract and chain

### Medium: review BUSINESS_DETAILS.md

- Same request as under Database and API: the chain owner reviews it too,
  because signup and participant registration fill these fields. See
  [BUSINESS_DETAILS.md](BUSINESS_DETAILS.md).

## Done

Closed and already used by the frontend.

Merged from main on 2026-12-12 (a03710c, 20d3684; frontend not updated yet):

- `GET /categories` with codes, English and Arabic labels and `otherField`;
  the category fields take codes only (422 otherwise)
- farm record `location_name`, `latitude`, `longitude` next to the
  governorate code in `location`; `latitude` and `longitude` in profiles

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
