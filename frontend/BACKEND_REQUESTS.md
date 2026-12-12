# Requests from the frontend

What the frontend still needs from the backend, sorted by priority.
Last updated: 2026-12-12.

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

### High: place name and coordinates for the farm location

- **Now:** since a03710c the farm record's `location` must be a governorate
  code. The frontend picks the place on a map or from the device and sends
  "Place, Area (lat, lng)" in `location`, for example "Burqin, Jenin
  (32.4597, 35.2722)", so after the backend is rebuilt every create batch
  gets 422.
- **Ask:** in the farm record, keep `location` as the governorate code and
  add:
  - `location_name`: the town or village, free text, up to 255;
  - `latitude` and `longitude`: two numbers (WGS84, latitude -90 to 90,
    longitude -180 to 180, up to 6 decimals), sent together or not at all.
  All three hashed like the other record fields, and returned in
  `/history`, `/verify` and the job board's `outgoingDetails`.
  Optional, same idea: `latitude` and `longitude` next to the profile's
  free text `location`.
- **Why two numbers and not one text:** they can be checked (range,
  numbers), and a map on /trace can read them without parsing text.
- **Frontend:** until then it keeps sending "Place, Area (lat, lng)" in
  `location`, which the new validation refuses. Then it sends the
  governorate from the map point, the place name and the coordinates.
- **Needed by:** creating batches on the rebuilt backend, and the demo.

### Medium: fixed choices for record and profile fields

- **Now:** these fields are free text. Every user writes the same thing in a
  different way ("Nabali", "nabali", "نبالي"), so search, filters and
  statistics cannot group them, and the consumer page cannot translate them.
- **Ask:** a fixed list of allowed values for each field below, owned by the
  backend:
  - each value has a stable code in snake_case (stored in the record and
    hashed) and a label in English and Arabic;
  - the lists are served by one public route (name and shape your choice),
    documented in API.md and the OpenAPI spec, so the frontend builds its
    dropdowns from it and does not copy them;
  - prepare and save reject a value that is not on the list (422 with a
    `code`, like the other field errors);
  - where the list says "other", a free text field next to it holds what the
    user typed (field name your choice), required only when "other" is
    picked;
  - records saved before the change keep their free text and still verify.
- **Fields and suggested values** (a draft from the frontend, partly from
  seed-demo.js; please check them with someone from the olive sector):
  - Farm record:
    - `olive_type`: nabali, nabali_mohassan, souri, k18, rumi, other
    - `cultivation_method`: traditional_rain_fed, organic, intensive, other
    - `irrigation_method`: rain_fed, drip, supplementary, other
    - `harvesting_method`: hand_picked, hand_picked_nets, mechanical_combs,
      mechanical_shaker, other
  - Transport pickup and delivery:
    - `pickup_condition`: good, acceptable, poor
    - `olive_condition`: fresh, slightly_bruised, partly_damaged
    - `oil_condition`: clear, cloudy, sediment
    - `packaging_condition` (also storage, exporter and importer listings):
      sealed_intact, minor_damage, damaged_leaking
    - `delay_reason` (already a list: checkpoint, road_closure, other):
      suggested additions truck_breakdown, weather, traffic
  - Mill:
    - `arrival_condition`: good, acceptable, poor
    - `olive_quality`: premium, grade_a, grade_b, grade_c
    - `storage_condition`: cool_ventilated_hall, shaded_area, open_air
    - `extraction_method`: cold_press, two_phase, three_phase,
      traditional_stone_press, other
    - `oil_quality` (IOC categories): extra_virgin, virgin, ordinary_virgin,
      lampante
  - Storage, exporter, importer and retailer:
    - `product_condition` (every receipt and listing that has it): good,
      acceptable, poor
  - Retailer profile details:
    - `businessType`: supermarket, grocery, specialty_store, online_shop,
      wholesaler, other
- **Optional, suggested by the frontend:**
  - `delay_location`: a list of the usual checkpoints (huwwara, zatara,
    qalandia, container, ...) plus other.
  - Mill `packaging_details` stays free text, but a new packaging type field
    next to it could take: tin_16l, glass_bottles, plastic_jerrycans,
    bulk_tank, other.
  - Exporter `destinationMarkets`: several choices instead of free text
    (jordan, gulf, europe, north_america, other).
- **Not in this request:** `location` (farm record and profile). The
  frontend will pick it on a map or from the device's position and keep
  sending text in the same field.
- **Frontend:** waits for this; then it turns these inputs into dropdowns
  from the route and shows the label in the page's language.
- **Needed by:** easier forms and translated values on the consumer page.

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

Nothing open.

## Done

Closed and already used by the frontend.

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
