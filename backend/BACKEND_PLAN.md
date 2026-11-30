# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Unsaved steps count as verified** (Not started): `integrityStatus` only looks at stored records, so a batch whose chain event carries a data hash but whose record was never saved (DEMO-23, oil pickup to the exporter) shows `verified`. A hashed event (`harvestDataHash`, `outgoingDataHash` or `intakeDataHash` not zero) with no stored record should make it `incomplete`, in `GET /batches/:id/verify` and `POST /batches/verify`.

## DB track

- **Unit tests on Vitest** (Not started): move the DB-side unit tests from `backend/test/` (still on `node --test`) to `backend/tests/unit/`, then make `npm test` run only Vitest and drop `test/` from the format scripts.
- **Total count for paged lists** (Not started): the paged routes return no total, so the frontend loads whole lists to show "Page 2 of 5". Return the number of matches with each paged answer.
- **Search on participants and received batches** (Not started): `GET /admin/participants` and `GET /me/batches/received` take `limit` and `offset` but no search, so the frontend loads everything and searches in the browser. Add a `query` filter (name, location or address; batch ID, farm or olive variety), like `GET /batches`.
- **Licence certificate on the profile** (Not started): each participant sends one PDF licence certificate, once. Applications already carry it (`licenseCertificate: { name, sha256 }` in `GET /registration-applications/*`, stored inside the application `profile` JSON and left out of the profile passed to `confirm-role-change`). The participant profile should store it too: copied from the approved application or set by the admin at registration, shown on the admin participant page and replaceable from Settings.
- **New routes in the OpenAPI list** (Known limit): every new DB-only route needs an entry in `src/api/openapi/routes.js` and `npm run docs:openapi`, or `tests/unit/openapi.test.js` fails.
