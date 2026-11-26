# Backend Plan

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

- **Transport delays.** Not started. Add optional `delay_minutes`, `delay_reason` and `delay_location` fields to the delivery records.

## DB track

- **Transport delays in statistics.** Not started. Store the delay fields so they can be searched and shown in statistics.
