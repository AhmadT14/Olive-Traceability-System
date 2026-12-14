# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Clear the map point in registration** (Not started, Low in `frontend/BACKEND_REQUESTS.md`, 2026-12-13): `confirm-role-change` keeps the stored `latitude`/`longitude` when none are sent and refuses `null`, so an admin who changes a known wallet's location cannot remove its old point. Accept `null` for both together, like `PATCH /me/profile` (`latitudeSchema.nullable()` with `coordinatesTogether`, see `updateProfileSchema` in `src/validation/participant.schemas.js`).
- **MetaMask nonce after a wipe** (Not started, Medium, 2026-12-13): after a fresh deploy Anvil starts the dev accounts at nonce 0 while MetaMask keeps its higher number, so transactions wait in Anvil's queue. Bayan asks to raise their nonce with `anvil_setNonce` at the end of `scripts/seed.sh`, to a number that grows with every wipe (for example `$(date +%s) / 60`).
- **hCaptcha site key in Docker** (Not started, discovered by Basel, before going public): the frontend reads `VITE_HCAPTCHA_SITE_KEY` at build time, so the `frontend` service in `docker-compose.yml` needs `build.args` passing it (default hCaptcha's test key `10000000-ffff-ffff-ffff-000000000001`), together with an `ARG` in `frontend/Dockerfile` from Bayan. The backend already takes `HCAPTCHA_SECRET` from `.env`.
- **Review BUSINESS_DETAILS.md** (Not started, Medium): Bayan asks the chain owner to review `frontend/BUSINESS_DETAILS.md` for signup and registration. Basel's review of the profile fields was sent to Bayan on 2026-12-14.

## DB track

Nothing open.
