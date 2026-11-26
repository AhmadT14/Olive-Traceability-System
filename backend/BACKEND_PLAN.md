# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Transport delays.** Not started. Add optional `delay_minutes`, `delay_reason` and `delay_location` fields to the delivery records. The DB track's admin routes (`GET /admin/stats/delays`, `GET /admin/delays`) already read these three fields from the saved delivery record, with `delay_minutes` as a number (or a numeric string) and the other two as text; if the names or types change, tell the DB track.

## DB track

No item in progress.
