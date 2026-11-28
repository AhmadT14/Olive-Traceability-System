# Requests from the frontend

What the frontend still needs from the backend, sorted by priority.
Last updated: 2026-11-28.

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

### Low: the total count for paged lists

- **Now:** the paged routes (API.md "Paging") give no total, so a page
  loaded with `limit` and `offset` cannot say "Page 2 of 5" or "Showing 21
  to 40 of 87". Users found paging without that unclear. So the frontend
  loads the whole list and pages it in the browser (All batches, Delays,
  Role history, Applications). Fine while the lists are short, but every
  visit loads everything.
- **Ask:** send the total number of matches with each paged answer. To keep
  the response shape unchanged (API.md promises that), a response header
  such as `X-Total-Count` would do; a `total` field next to the list works
  too if you prefer. Also expose the header for CORS
  (`Access-Control-Expose-Headers`) if you choose the header.
- **Why:** with a total the frontend can page on the server (load 20 rows,
  not all) and still show "Page 2 of 5".
- **Needed by:** no phase. The frontend works without it.

### Low (optional): server side search for two lists that grow

- **Now:** `GET /admin/participants` and `GET /me/batches/received` take
  `limit` and `offset`, but no search or sort. The frontend loads the whole
  list and searches it in the browser (Participants page, facility Batch
  history), so those two pages are not paged: paging would make the search
  miss everything outside the current page.
- **Ask:** a `query` filter on both (name, location or address for
  participants; batch ID, farm name or olive variety for received batches),
  like `GET /batches` has. Then the frontend can page them too.
- **Why:** in real use these grow large: thousands of farmers, and a mill
  receives hundreds of batches every season. Not needed for the demo, where
  every list is short.
- **Needed by:** no phase. Future work.

### Low (optional): more statistics

- **Now:** the frontend computes the charts on the client from
  `/me/batches/created`, `/me/batches/received`, `/transporter-jobs` and
  `/admin/participants`.
- **Ask:** nothing for now. If the lists grow large, server side totals per
  month (batches and kilograms or litres) would replace the client counting.
- **Needed by:** no phase.

## Smart contract and chain

### Medium: Anvil's clock falls behind after a restart

- **Now:** Anvil runs with `--state /data/state.json`. After Docker or the
  computer restarts, it continues its clock from the last saved block, not
  from the real time. Seen 2026-11-28: a delivery saved in the database at
  17:01 UTC was mined in a block dated the day before at 12:08 UTC, about
  29 hours behind.
- **Effect:** every time read from the chain is wrong: role history, the
  farmer's batch dates, and the 48 hour reservation deadline
  (`reservedUntil`), which then runs out later than it says.
- **Ask:** set the chain time to the real time when Anvil starts (for
  example `evm_setNextBlockTimestamp` with the current time, then
  `evm_mine`, in the start command), or another way you prefer.
- **Workaround now:** after each start, run
  `docker compose exec anvil sh -c 'cast rpc evm_setNextBlockTimestamp $(date +%s) && cast rpc evm_mine'`.
- **Needed by:** the demo (10g).

## Done

Closed and already used by the frontend.

Smart contract and chain:

- the API port is bound to `127.0.0.1` in Docker, so only nginx reaches it
  while `TRUST_PROXY=1`
- `isAdmin` and `expiresAt` in login and `/auth/me`
- `args.batchId` in `/history` is now the `0x...` topic hash (commit 7c965b3)
- registering a second role keeps the saved profile `details`

Database and API:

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
