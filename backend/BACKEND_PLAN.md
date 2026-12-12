# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Category codes in the demo seed** (Not started): sixteen record and profile fields now take a code from a fixed list instead of free text (`src/validation/categories.js`, served by `GET /categories`; see "Categories" in API.md). `scripts/seed-demo.js` still sends the old text in 14 places (for example `olive_type: "Nabali"`, `irrigation_method: "rain-fed"`, `extraction_method: "cold press"`, `oil_quality: "extra virgin"`, `olive_condition: "fresh"`, `businessType: "Grocery"`, `destinationMarkets` as text), so the `demo-seed` service in `docker compose up` fails with `422` until those values become codes (`nabali`, `rain_fed`, `two_phase`, `extra_virgin`, `good`, `grocery`, `["JO", ...]`). The unit, integration and e2e test data already use the codes.

## DB track

Nothing open.
