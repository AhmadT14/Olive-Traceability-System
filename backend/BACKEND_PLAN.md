# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Category codes in the demo seed** (Not started): the record and profile category fields take a code from a fixed list (`CATEGORIES` in `src/validation/categories.js`, served with English and Arabic labels by `GET /categories`; see "Categories" in API.md). `scripts/seed-demo.js` still sends the old free text (for example `location: "Nablus"`, `olive_type: "Nabali"`, `cultivation_method: "traditional rain-fed"`, `olive_quality: "A"`, `extraction_method: "two-phase cold extraction"`, `oil_quality: "extra virgin"`, `storage_condition`, `packaging_condition`, `businessType: "Grocery"`, `destinationMarkets` as text, and `delay_location` as free text), so the `demo-seed` service in `docker compose up` fails with `422` until every value is a code (`nablus`, `nabali`, `traditional_rain_fed`, `grade_a`, `two_phase`, `extra_virgin`, `cool_ventilated_hall`, `sealed_intact`, `grocery`, `["jordan", "gulf"]`, `huwwara`; a value picked as `other` needs its `_other` text; `olive_condition: "fresh"` and `oil_condition: "clear"` are already valid). Its local `DELAY_REASONS` can use the new reasons too. The unit, integration and e2e test data and `scripts/seed-db.js` already use the codes. Bayan raised this as High in `frontend/BACKEND_REQUESTS.md` (2026-12-12); she also asks to add a postal `address` to every seeded profile (Low), which `scripts/seed-db.js` already does for the DB seed.
- **New record fields in the hash** (Not started, discovered by Basel): these optional record fields are saved and returned with the record but not hashed, so `/verify` does not cover them:
  - farm: `location_name`, `latitude`, `longitude`, `olive_type_other`, `cultivation_method_other`, `irrigation_method_other`, `harvesting_method_other`;
  - mill outgoing: `packaging_type`, `extraction_method_other`, `packaging_type_other`;
  - transport delivery (olive and oil): `delay_reason_other`, `delay_location_other`.

  Add them through `OPTIONAL_HASH_FIELDS` in `src/hashing/fields.js`, never to `HASH_FIELDS`, which would change the hash of every saved record. The delivery stages already have an optional group (the delay fields), and `canonicalValues` appends a group whole when any of its fields is set, so adding the two other texts to that group would change the hash of every saved delayed delivery: they need a second optional group (or a canonical form that skips empty optional values). A record saved with these fields before the change will then fail `/verify`, so land it before demo data is created with them, and drop the "not part of the record hash yet" sentences from API.md.
- **Stale other text on registration** (Not started, discovered by Basel, Low): `buildRoleProfile` in `src/services/roleProfile.js` merges the registered `details` over the stored ones, so registering a retailer with `businessType: "grocery"` over a stored `businessType: "other"` keeps the old `businessTypeOther`. `PATCH /me/profile` drops it (`PROFILE_OTHER_FIELDS` in `src/validation/participant.schemas.js`); the same few lines would fix registration.

## DB track

Nothing open.
