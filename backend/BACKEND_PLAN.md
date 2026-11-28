# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

No item in progress.

## DB track

- **Unit tests on Vitest** (Not started): move the DB-side unit tests from `backend/test/` (still on `node --test`) to `backend/tests/unit/`, then make `npm test` run only Vitest and drop `test/` from the format scripts.
- **New routes in the OpenAPI list** (Known limit): every new DB-only route needs an entry in `src/api/openapi/routes.js` and `npm run docs:openapi`, or `tests/unit/openapi.test.js` fails.
