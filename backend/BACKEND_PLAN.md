# Backend Plan

Open backend work, split into a Chain track and a DB track. Each track updates
its own items after each step and removes them when they are done.

- **Chain track:** contracts, deploy and seed scripts, ABIs, `src/chain/`, `src/hashing/`, login, signup, and every route that prepares a transaction or verifies a mined one.
- **DB track:** `src/db/` (including `src/db/repositories/`), migrations, DB seed, and DB-only routes (profiles, availability, job board, statistics).

## Chain track

| Status      | Item |
| ----------- | ---- |
| Known limit | **History can miss the newest event.** Found by Basil on 2026-11-14: one of three e2e runs failed "history holds this batch's 29 events" with 28, right after the last transaction; the index caught up seconds later (chain logs and `/history` both showed 29), and two reruns passed all 55 checks. `syncEvents()` probably reads a cached block number from the provider and stops one block short. Reads that sync before answering (`/history`, created batches, `/me/batches`) can be one block behind for a moment. |

## DB track

No item in progress.
