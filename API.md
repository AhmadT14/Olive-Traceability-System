# Backend API

The backend is an Express JSON API that coordinates the Olive Traceability System's smart contracts and PostgreSQL records. It reads current participant and batch state from the blockchain. Record details are stored off chain, while hashes of those details are included in on chain events so the API can check their integrity later.

## OpenAPI spec

The backend serves an OpenAPI 3.1 spec of every route, generated from the same Zod schemas that validate requests and responses: Swagger UI at `GET /docs`, the JSON at `GET /openapi.json`, and a copy in `backend/openapi.json` (rebuilt with `npm run docs:openapi`; a unit test fails while it is out of date or a route is missing from the list in `backend/src/api/openapi/routes.js`). The spec is the reference for request fields, response fields, types and status codes. This document describes the rules and workflows behind them.

## Base URL and conventions

The local API address is `http://localhost:3000`. Routes below are relative to that address; the server currently does not add an `/api` prefix. Requests with a body use JSON (`Content-Type: application/json`). Batch IDs are strings up to 64 characters. Ethereum addresses use the `0x` plus 40 hexadecimal character format; transaction hashes use `0x` plus 64 hexadecimal characters. Date fields in records (`harvest_date`, `pressing_date`, `storage_start_date`, `storage_end_date`) must be real calendar dates written `YYYY-MM-DD`, with no spaces or time; anything else is a `422`, on the prepare route and on the save route alike. The date is part of the hashed record, so the same text must be sent to both.

Protected routes require a JWT in the header:

```http
Authorization: Bearer <token>
```

The API returns JSON. Errors always use the same envelope: `{ "error": "<message>", "code": "<CODE>" }` (see [Error codes](#error-codes)), plus `details` (Zod's `flatten()` output) when a request field failed validation. Status codes are `400` for a malformed request (invalid JSON, unknown path, bad path/query parameter, or a missing body), `422` for a well-formed JSON body that fails its field schema, `401` for missing or invalid authentication, `403` for a role or caller permission failure, `404` for a missing chain record, `409` for a conflict with the current workflow state, `500` for a chain or database failure, `503` (`chain unavailable`) when login or `/auth/me` cannot read the chain, `503` (`session store unavailable`) when the auth routes or a Bearer route cannot reach Redis, and `429` (`too many requests; try again in a minute`) when `/auth/nonce` or `/auth/login` is called more than 20 times a minute from one IP address (each route counts separately; the `RateLimit` and `RateLimit-Policy` headers show the remaining allowance). Every response carries an `X-Request-Id` header; a client may send its own (letters, digits, `-` and `_`, up to 64 characters), and the backend logs it with any server error, so quote it when reporting a problem. Responses are also validated against a schema before they are sent; a mismatch is a server bug and returns a generic `500`.

Batch IDs: every batch ID, in a path (`/batches/:id/...`) or in a body (`batchId`, `batchIds`), must have the form `NAB-2026-7K3Q`: three capital letters for the farm's place, the four-digit harvest year, and four characters from `A`-`Z` and `2`-`9` except `I` and `O` (no `0`, `1`, `I` or `O`, so the code reads easily off a label). Spaces around it are ignored and small letters are read as capitals, so `nab-2026-7k3q` finds `NAB-2026-7K3Q`; responses and stored records always use the capital form. A malformed ID is a `400` (`invalid batch id`) in a path and in `prepare-claim`, `prepare-handover` and `prepare-receipt`, and a `422` (`invalid payload`) in the other bodies, such as `POST /batches/prepare` and the listing routes.

Paging: `GET /batches`, `GET /admin/delays`, `GET /transporter-jobs` (every variant), `GET /me/batches/created`, `GET /me/batches/received`, `GET /me/pending`, `GET /admin/participants`, `GET /admin/participants/:address/events`, `GET /admin/role-changes` and `GET /admin/registration-applications` accept optional `limit` (an integer from 1 to 100) and `offset` (an integer from 0, default 0) query parameters. Without `limit` the whole list is returned, as before. Every paged answer also carries `total`, the number of matches before paging, so a client can show "page 2 of 5" without loading the whole list. Any other value is a `400` (`limit must be an integer from 1 to 100` or `offset must be a non-negative integer`).

CORS is off by default, which is all a same-origin setup needs (the Vite dev proxy, or the frontend and the API behind one domain). To serve the frontend from another origin, set `CORS_ORIGIN` to that origin, or to several separated by commas (for example `CORS_ORIGIN=https://olive.example,http://localhost:5173`). Only the listed origins get CORS headers; preflight requests are answered, and `X-Request-Id` is exposed to the browser.

Proxies: the sign-in rate limit counts requests per client IP. Behind a reverse proxy (such as the nginx of the Docker frontend) every request comes from the proxy's IP, so set `TRUST_PROXY` to the number of proxies in front of the API (`1` for one nginx) and have the proxy send `X-Forwarded-For`; the limit then counts the client address the nearest proxy reports. The default, `0`, ignores `X-Forwarded-For`, which is right when clients reach the API directly. The Docker setup sets `TRUST_PROXY=1` and publishes the API port only on `127.0.0.1`, so other machines reach it through nginx. Only trust a proxy that clients cannot bypass: a client that reaches the API directly can then send its own `X-Forwarded-For`.

### Rate limits and CAPTCHA

- **General limit:** every route except `/health` and `/metrics` allows `API_RATE_LIMIT` requests a minute per client IP (default 300, `0` turns it off), counted in Redis. Over it the answer is `429` `TOO_MANY_REQUESTS` with a `Retry-After` header in seconds (exposed to CORS clients). If Redis fails the request goes through.
- **Public lookups:** `GET /batches/:id/chain`, `GET /batches/:id/history`, `GET /batches/:id/verify`, `POST /batches/verify` and `GET /participants/:address/profile`. Each IP may look up `CAPTCHA_FREE_LOOKUPS` different batches a minute (default 3) without a CAPTCHA. The same batch counts once however many of its routes are read, and every id in a `POST /batches/verify` list counts. The next new batch is answered at once, before any chain or database work, with `429` `CAPTCHA_REQUIRED`; a profile lookup is refused the same way while that IP owes a CAPTCHA.
- **Token:** send the solved hCaptcha token in the `X-Captcha-Token` header (up to 4096 characters) with the refused request again. The backend checks it once with hCaptcha's `siteverify`; a valid token lets that IP look up batches freely for the next minute, an invalid one is `429` `CAPTCHA_REQUIRED` again, and an hCaptcha outage is `503` `CAPTCHA_UNAVAILABLE`.
- **Cached answers:** without a participant token (see the next point), `GET /batches/:id/verify`, `GET /batches/:id/history` and each batch of `POST /batches/verify` are answered from a copy kept in Redis for 30 seconds, so a public answer may be up to 30 seconds old: a new record, a database change or an expired reservation shows on the public page within that time. Lookups of one batch that arrive together are computed once. With a participant token the answer is always computed fresh. Calls to the chain give up after 10 seconds.
- **Signed-in participants:** a request with a valid `Authorization: Bearer` token of a wallet that held a role, or was the registry admin, when the token was issued skips the CAPTCHA and is not counted (the general limit still applies). A token without a role, or one that is expired, invalid or signed out, is treated as no token: the request is counted and may get the CAPTCHA, never a `401`.
- **Setup:** the secret key is `HCAPTCHA_SECRET` on the server only; the site key goes to the frontend as `VITE_HCAPTCHA_SITE_KEY`. hCaptcha's test pair works on localhost: site key `10000000-ffff-ffff-ffff-000000000001`, secret `0x0000000000000000000000000000000000000000`, token `10000000-aaaa-bbbb-cccc-000000000001`. The CAPTCHA is off when `HCAPTCHA_SECRET` is empty or Redis is not configured. If Redis fails during a check the lookup goes through.

### Error codes

Every error carries `code`, a stable name for what went wrong. A client should branch on `code`, not on the `error` text: the text may be reworded or carry values (a role, a file hash, a revert reason), the code does not change. Several messages can share one code when they mean the same thing to the user (for example every `... event was not submitted by caller` is `TX_NOT_FROM_CALLER`). Every `500` is `INTERNAL_ERROR`; its `error` text names the failing step for the logs only. The OpenAPI `Error` schema lists the codes as an enum.

| Code | Status | Meaning |
| --- | --- | --- |
| `INVALID_JSON` | 400 | The body is not valid JSON. |
| `INVALID_PAYLOAD` | 400, 422 | The body is missing (400) or fails its schema (422, with `details`). |
| `BODY_TOO_LARGE` | 413 | The body is over the size limit. |
| `UNSUPPORTED_ENCODING` | 415 | The body has an unsupported content encoding. |
| `NOT_FOUND` | 404 | No route matches the path. |
| `TOO_MANY_REQUESTS` | 429 | The sign-in rate limit or the general rate limit is reached; the general one sends `Retry-After` (seconds). |
| `CAPTCHA_REQUIRED` | 429 | A public lookup needs a solved CAPTCHA (see [Rate limits and CAPTCHA](#rate-limits-and-captcha)). |
| `CAPTCHA_UNAVAILABLE` | 503 | The CAPTCHA token could not be checked with hCaptcha; try again. |
| `INTERNAL_ERROR` | 500 | A chain, database or server failure. |
| `CHAIN_UNAVAILABLE` | 503 | Login or `/auth/me` cannot read the chain. |
| `SESSION_STORE_UNAVAILABLE` | 503 | Redis cannot be reached. |
| `INVALID_ADDRESS`, `INVALID_APPLICATION_ID`, `INVALID_BATCH_ID`, `INVALID_FILE_HASH`, `INVALID_JOB_ID`, `INVALID_TX_HASH` | 400, 422 | A path parameter or body field has the wrong form. |
| `INVALID_DELAY_FILTER`, `INVALID_DETAILS_TYPE`, `INVALID_LIMIT`, `INVALID_MINE`, `INVALID_OFFSET`, `INVALID_QUERY`, `INVALID_ROLE`, `INVALID_SEARCH`, `INVALID_STATUS`, `STATUS_REQUIRES_MINE` | 400 | A query parameter is wrong. |
| `INVALID_PROFILE_DETAILS` | 422 | Profile `details` do not fit the role. |
| `INVALID_FILE_NAME` | 400 | `X-File-Name` is not URL-encoded. |
| `MISSING_FILE` | 400 | An upload has an empty body. |
| `UNSUPPORTED_FILE_TYPE`, `FILE_TYPE_MISMATCH` | 415 | An upload is not PDF, PNG, JPEG or WebP, or its bytes do not match its type. |
| `MISSING_TOKEN`, `INVALID_TOKEN`, `SESSION_SIGNED_OUT`, `SESSION_TOO_OLD` | 401 | No usable session; sign in again. |
| `NONCE_EXPIRED`, `MISSING_SIGNATURE`, `INVALID_SIGNATURE`, `SIGNATURE_MISMATCH` | 401, 422 | Login failed. |
| `NOT_FARMER`, `NOT_MILL`, `NOT_STORAGE`, `NOT_EXPORTER`, `NOT_IMPORTER`, `NOT_RETAILER`, `NOT_TRANSPORTER`, `NOT_ADMIN`, `NOT_OWNER` | 403 | The caller lacks the role the action needs. |
| `NO_ROLE` | 403 | The wallet has no registered role. |
| `ROLE_REQUIRED_FOR_UPLOAD` | 403 | A wallet without a role may upload only its PDF licence certificate. |
| `NOT_CUSTODIAN`, `NOT_PENDING_TARGET`, `NOT_RECEIPT_CUSTODIAN` | 403, 409 | The caller does not hold the batch, or is not the handover target. |
| `TX_NOT_FROM_CALLER` | 403, 409 | The transaction was sent by another wallet. |
| `CANNOT_RELEASE` | 403 | Only the transporter who holds the reservation can release it. |
| `APPLICATION_NOT_FOUND`, `APPLICATION_ALREADY_PENDING`, `APPLICATION_ALREADY_REVIEWED`, `APPLICATION_STATE_CHANGED` | 404, 409 | Registration application state. |
| `ALREADY_HAS_ROLE`, `DOES_NOT_HAVE_ROLE`, `ROLE_STATE_MISMATCH`, `ALREADY_ADMIN`, `OWNER_CANNOT_BE_REMOVED` | 409 | A role or admin change does not fit the wallet's roles on chain. |
| `PARTICIPANT_NOT_FOUND`, `PROFILE_NOT_FOUND` | 404 | No such participant or profile. |
| `FILE_NOT_FOUND` | 404 | No stored file with that hash. |
| `ATTACHMENT_NOT_STORED`, `ATTACHMENT_NOT_OWNED` | 409, 403 | A cited attachment was not uploaded, or was uploaded by another wallet. |
| `LICENSE_NOT_PDF`, `LICENSE_NOT_STORED`, `LICENSE_NOT_OWNED` | 400, 409, 403 | The licence certificate is not a stored PDF of the caller. |
| `BATCH_NOT_FOUND`, `NO_EVENTS` | 404 | No such batch, or no events for it. |
| `BATCH_ALREADY_EXISTS` | 409 | The batch ID is taken. |
| `BATCH_WRONG_STAGE`, `BATCH_NOT_LISTED_BY_STAGE` | 409 | The batch is not at the caller's stage. |
| `BATCH_NOT_LISTABLE`, `BATCH_AT_FINAL_STAGE`, `BATCH_IN_TRANSIT` | 409 | The batch cannot be listed now. |
| `BATCH_NOT_LISTED`, `BATCH_NO_LONGER_LISTED`, `BATCH_NOT_RESERVED`, `BATCH_NOT_RESERVED_BY_CALLER`, `BATCH_RESERVED_BY_OTHER`, `BATCH_RESERVED_AGAIN`, `RESERVATION_BLOCKED`, `BATCH_NOT_HANDOVER_READY` | 409 | The batch's custody status does not allow the action. |
| `DESTINATION_NOT_REGISTERED`, `DESTINATION_WRONG_ROLE`, `DESTINATION_UNAVAILABLE`, `DESTINATION_NOT_IN_DIRECTORY`, `NO_CHAIN_DESTINATION` | 400, 409 | The chosen or on-chain destination is not valid. |
| `TARGET_WRONG_ROLE`, `TARGET_NOT_DESTINATION` | 400, 409 | The handover target is not the batch's next stage or destination. |
| `TRANSPORTER_UNAVAILABLE` | 409 | The transporter is marked unavailable. |
| `JOB_NOT_FOUND`, `JOB_NOT_AVAILABLE`, `JOB_WRONG_STATUS`, `JOB_NOT_RESERVED`, `JOB_NOT_RESERVED_BY_TRANSPORTER`, `JOB_ALREADY_CLAIMED`, `JOB_STATE_CHANGED`, `NO_OPEN_JOB`, `NO_CLAIMED_JOB`, `NOT_HOLDING_BATCH`, `NO_PENDING_HANDOVER` | 404, 409 | Transporter job state. |
| `TX_NOT_FOUND`, `TX_EVENT_NOT_FOUND` | 404, 409 | The transaction is not mined, failed, or has no matching event. |
| `TRANSACTION_WOULD_FAIL` | 409 | A prepare route ran the transaction and it would revert; `error` holds the contract reason. |
| `HASH_MISMATCH` | 409 | The record does not match the hash on chain. |
| `BATCH_RECORD_MISSING`, `INTAKE_RECORD_MISSING` | 409 | An earlier record must be saved first. |
| `RECEIPT_NOT_DEFINED_FOR_STAGE` | 409 | The batch's stage has no receipt record, or a mill receipt was sent to `POST /batches/:id/receipt` instead of `/mill-intake`. |
| `BATCH_ALREADY_RECORDED`, `RECORD_ALREADY_RECORDED`, `RESERVATION_ALREADY_RECORDED` | 409 | The record is already saved. |

## Authentication

Login uses a wallet signature. Request a one time nonce, sign the returned `message` exactly as received with the wallet, then exchange the signature for a JWT. The message follows the Sign-In with Ethereum format (EIP-4361):

```text
localhost:5173 wants you to sign in with your Ethereum account:
0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC

Sign in to Olive Traceability.

URI: http://localhost:5173
Version: 1
Chain ID: 31337
Nonce: 52db72babcb5fb8895198386458a970b
Issued At: 2026-11-02T14:46:57.146Z
Expiration Time: 2026-11-02T14:51:57.146Z
```

The first line and `URI` come from the backend settings `AUTH_DOMAIN` (default `localhost:5173`) and `AUTH_URI` (default `http://localhost:5173`); set them to the frontend's address. `Chain ID` is the backend's `CHAIN_ID`. Login answers `401` with `nonce missing or expired`, `invalid signature` or `signature does not match address`, and `503` when the chain cannot be read. Nonces expire after five minutes and are consumed by the login attempt. They are kept in Redis when `REDIS_URL` is set, so a restart does not affect logins in progress. Without it they are kept in the backend's memory: a restart invalidates logins in progress, and the store is capped (10,000 pending nonces, oldest dropped first) so unauthenticated requests cannot grow it without limit.

| Method and path | Auth | Purpose |
| --- | --- | --- |
| `POST /auth/nonce` | No | Body: `{ "address": "0x…" }`. Returns `{ address, nonce, message }`. |
| `POST /auth/login` | No | Body: `{ "address": "0x…", "signature": "0x…" }`. Verifies the signature, reads active on chain roles, and returns `{ address, roles, isAdmin, isOwner, expiresAt, token }`. |
| `GET /auth/me` | Bearer | Returns `{ address, roles, isAdmin, isOwner, expiresAt }`, with `roles`, `isAdmin` and `isOwner` read live from the registry. `isOwner` is `true` only for the registry owner, the one admin who can add and remove other admins. |
| `POST /auth/refresh` | Bearer | No body. Reads the current roles from the registry and returns a new token in the same shape as `/auth/login`. Use it after the admin grants or revokes a role, so the user needs no new login. |
| `POST /auth/logout` | Bearer | No body. Signs out the caller's session: the token and every token refreshed from the same sign-in are rejected from now on. Other sessions of the same wallet (another browser) stay signed in. Answers `204` with no body. |
| `POST /admin/participants/:address/sign-out` | Bearer (admin) | No body. Signs out every session of the wallet that started before this call; a new MetaMask sign-in after it works as usual. Answers `204` with no body. `400` (`invalid address`) for a bad address, `403` for a non-admin. The backend logs `admin <admin> signed out <wallet>` for each call. |

Tokens are HS256 JWTs with issuer `olive-traceability` and audience `olive-traceability-api`; tokens without them are rejected. Tokens expire after one hour; `/auth/refresh` before expiry gives a new one-hour token. A session never lasts more than 24 hours from the MetaMask sign-in: a refreshed token expires at that limit at the latest, and after it `/auth/refresh` answers `401` (`session too old; sign in again`). `expiresAt` is the token's expiry as an ISO 8601 timestamp, returned by `/auth/login`, `/auth/refresh` and `/auth/me`. `/auth/me` reads `roles` and `isAdmin` from the registry on every call, so it shows a new role or an admin handover at once. The token itself keeps the roles from when it was issued until it is refreshed, and a registry admin's token also carries `admin: true`; every route that acts on chain checks the roles on chain again anyway.

Each MetaMask sign-in starts a session with its own id (the `sid` claim), which `/auth/refresh` keeps. A token of a signed-out session (`/auth/logout` or the admin sign-out) is rejected with `401` (`session signed out`); the client should drop it and sign in again. A token without a `sid` (issued before sessions had ids) is rejected with `401` (`invalid or expired token`). Login nonces, sign-outs and the sign-in rate limit are kept in Redis when `REDIS_URL` is set (the Docker setup sets it), so they survive a backend restart and every backend instance sees the same ones; a sign-out is kept for 24 hours, the longest a session can last. Without `REDIS_URL` they are kept in the backend's own memory, which a restart forgets. If Redis cannot be reached, the backend does not start; if it goes down later, `/auth/nonce`, `/auth/login`, `/auth/logout`, the admin sign-out and every Bearer route answer `503` (`session store unavailable`) until it is back.

## Read routes

| Method and path | Auth | Purpose |
| --- | --- | --- |
| `GET /health` | No | Health check: `{ ok, checks }`, with `200` when every check is up and `503` (same body) when one is down. `checks.chain` reads the latest block within 2 seconds: `{ ok, blockNumber, blockTime, latencyMs }`, or `{ ok: false, error, latencyMs }`. A chain with no recent block is not counted as down (Anvil mines only when a transaction arrives). `checks.database` runs `select 1` against PostgreSQL within 2 seconds: `{ ok, latencyMs }`, or `{ ok: false, error, latencyMs }`; the backend keeps running while the database is down and reconnects when it is back. `checks.redis` (present only when `REDIS_URL` is set) pings Redis within 2 seconds: `{ ok, latencyMs }`, or `{ ok: false, error, latencyMs }`. `checks.reconciler` covers the draft saves and the reservation sweep (a run succeeds only when both do) and is `{ ok, enabled, lastRunAt, lastSuccessAt, lastError }`; it is down when its last successful run (or its start, before the first run) is older than three run intervals, and always up when `RECONCILE_INTERVAL_MS=0` turns it off (`enabled: false`). |
| `GET /metrics` | No | Prometheus metrics in the text format: `chain_rpc_duration_seconds` (histogram) and `chain_rpc_errors_total` by JSON-RPC `method`, `reconciler_runs_total` by `result` (`ok` or `failed`), `reconciler_last_success_timestamp_seconds`, `reconciler_drafts_total` by `outcome` (`confirmed`, `failed` or `pending`), `reconciler_freed_reservations_total`, and for every answered request `http_requests_total` (counter) and `http_request_duration_seconds` (histogram) by `method`, `route` (the route pattern such as `/transporter-jobs/:id/reserve`, never the raw URL; `unmatched` for unknown paths) and `status`. It holds no user data; in a real deployment, let only the metrics collector reach it. |
| `GET /openapi.json` | No | The OpenAPI 3.1 spec (see [OpenAPI spec](#openapi-spec)). `GET /docs` shows it in Swagger UI. |
| `GET /participants/:address/roles` | No | Reads the participant's active registry roles. |
| `GET /participants/:address/profile` | No | Public profile for the consumer page: `{ address, name, location, latitude, longitude, roles }` (`latitude` and `longitude` are numbers or both `null`). Contact details (phone, email, postal address) are never included. `404` if the backend has no profile for the wallet. |
| `GET /batches/:id/chain` | No | Reads current batch state from the custody contract. |
| `GET /batches/:id/history` | No | Combines on chain events with matching off chain record details. An event without stored details has `details: null`. Also returns `participants`, a map from lower-case wallet address to `{ name, location }` for every wallet in the batch's events (farmer, custodians, transporters, targets), so the consumer page needs no request per facility. A wallet with no profile is absent from the map. Only the events of this batch are read from the chain. |
| `GET /batches/:id/verify` | No | Recomputes hashes for stored records and compares them to their on chain events. See [Integrity results](#integrity-results). |
| `POST /batches/verify` | No | Body `{ batchIds }`: 1 to 50 batch IDs, none repeated (`422` otherwise). Returns `{ results: [{ batchId, integrityStatus }] }` in the order sent, with the same overall `integrityStatus` as `GET /batches/:id/verify`, or `not_found` for a batch that is not on chain. For lists that show one integrity result per batch. |
| `GET /tx/:hash` | No | Decodes a mined transaction and its recognized contract events. |
| `GET /destinations?role=MILL` | Bearer | Lists registered participants that currently have the MILL role. Used when creating a batch. Other roles are not accepted by this route. |
| `GET /batches/:id/destinations` | Bearer | Lists participants with the next stage's role for a batch that is ready to be listed by its current custodian. |
| `GET /transporter-jobs` | Bearer | Transporter only. Lists the open jobs that can be claimed (`status: "available"`), newest first. Each job has `id`, `status`, `batchId`, `stage`, `source`, `destination`, `outgoingDetails`, `reservedAt` (when the job was reserved, or `null`), `reservedUntil` (the on-chain deadline of a reserved job as an ISO timestamp, `null` for any other job), `reservationBlocked` (`true` when the caller cannot reserve this batch at its current stage because an earlier reservation of theirs at that stage ended without a pickup, see [Job reservation](#job-reservation)) and `createdAt`. A blocked job stays on the board. A reserved job is not on the open board. `outgoingDetails` is what the sender recorded for the listing, in camelCase, or `null` if there is no saved record. Farm listings give `quantity`, `oliveType` and `harvestDate`. Mill listings give `pressingDate`, `extractionMethod`, `outputQuantity`, `oilQuality`, `packagingDetails`, `qrCodeReference` and `notes`. Storage listings give `quantityReleased`, `storageEndDate`, `productCondition`, `packagingCondition`, `loadingDetails` and `notes`. Exporter and importer listings give `quantityShipped`, `shipmentDetails`, `productCondition`, `packagingCondition` and `notes`. |
| `GET /transporter-jobs?mine=true` | Bearer | Transporter only. Lists the caller's own jobs that are still in progress, same shape, with `status` `reserved` (reserved, not picked up yet; `reservedAt` is set), `claimed` (picked up) or `handover_pending` (handed over, waiting for the facility to confirm). A completed job drops off the list. Any value other than `true` or `false` is a `400`. |
| `GET /transporter-jobs?mine=true&status=completed` | Bearer | Transporter only. Lists the caller's completed jobs, same shape, with `status: "completed"`, newest first by `createdAt` (when the job was listed, not when it finished). `completed` is the only accepted `status`; any other value, or `status` without `mine=true`, is a `400`. |
| `GET /me/batches` | Bearer | Batches that concern the caller, read from live chain state: `{ holding, listedByMe, awaitingMyConfirmation }`, each a list of `{ batchId, status, stage, custodian, pendingTarget, destination, reservedBy, reservedUntil }` (the `/batches/:id/chain` fields). `holding` is every batch the caller is custodian of that is not listed (a transporter keeps a batch here until the facility confirms receipt). `listedByMe` is the caller's batches waiting for a transporter, whether `Listed` or `Reserved` (then `reservedBy` names the transporter and `reservedUntil` its deadline). `awaitingMyConfirmation` is batches a transporter has handed over to the caller. Only batches saved through this API are included. |
| `GET /me/batches/created` | Bearer (farmer) | Every batch the caller created as a farmer, newest first, so a batch stays in the list after a transporter has taken it: `{ batches: [{ batchId, status, stage, custodian, pendingTarget, destination, reservedBy, reservedUntil, harvestDate, quantity, olive_type, createdBlock, createdAt }] }`. `status`, `stage`, `custodian`, `pendingTarget`, `destination`, `reservedBy` and `reservedUntil` are the batch's current chain state. `harvestDate` is `YYYY-MM-DD` from the saved farm record (`null` if it has none). `quantity` (a string or a number, as it was saved) and `olive_type` also come from that record and are `null` if missing. `createdBlock` is the block of the `BatchCreated` event, and `createdAt` is that block's time as an ISO timestamp. `403` for a non-farmer. A batch created on chain but never saved through `POST /batches` is not listed. |
| `GET /me/batches/received` | Bearer | Every batch whose receipt the caller confirmed and saved through this API (the facility's intake record), newest first: `{ batches: [{ batchId, txHash, detailsType, receivedAt, quantityReceived }] }`. `detailsType` is the type of the intake record (`mill_intake`, `storage_intake`, `exporter_intake`, `importer_intake` or `retailer_intake`), so a wallet with two facility roles can tell which role received the batch. `txHash` is the receipt transaction and `receivedAt` is when its record was saved, as an ISO timestamp (normally seconds after the transaction was mined). `quantityReceived` comes from that record (a string or a number, as it was saved) and is `null` if missing. Optional `query` (up to 100 characters) matches part of the batch id, the farm name or the olive variety, ignoring letter case. Optional `detailsType` (one of the five values above) lists only the receipts of that type, and `total` counts only those; any other value is a `400`. A wallet that never confirmed a receipt gets an empty list. A receipt confirmed on chain but never saved through the API is not listed. |
| `GET /me/stats/created` | Bearer | Farmer only. Totals of the caller's created batches, the same batches as `GET /me/batches/created`: `{ total, kilograms, byMonth: [{ month, batches, kilograms }], byStage: [{ stage, count }] }`. `month` is `YYYY-MM` in UTC from the batch's creation on chain (`createdAt`), oldest first, only months with batches. `kilograms` adds up the farm record's `quantity` (a value that is not a number counts as 0), rounded to two decimals. `byStage` counts the batches by their current chain stage, one entry per stage in chain order, with `0` for an empty stage. `403` (`NOT_FARMER`) for a wallet without the FARMER role. |
| `GET /me/stats/received` | Bearer | Totals of the batches whose receipt the caller saved, the same batches as `GET /me/batches/received`: `{ total, byMonth: [{ month, detailsType, batches, quantity }] }`. One entry per month and record type (such as `mill_intake` or `storage_intake`), so olive kilograms and oil litres are never added together. `month` is `YYYY-MM` in UTC from when the receipt was saved (`receivedAt`), oldest first. `quantity` adds up `quantity_received` (a value that is not a number counts as 0), rounded to two decimals. |
| `GET /me/stats/jobs` | Bearer | Transporter only. Jobs per stage leg: `{ routes: [{ from, to, open, active, completed }] }`, one entry per leg in chain order (`FARMER`→`MILL`, `MILL`→`STORAGE`, `STORAGE`→`EXPORTER`, `EXPORTER`→`IMPORTER`, `IMPORTER`→`RETAILER`), with `0` where there are none. The leg comes from the job's listing record. `open` counts every `available` job in the database, for all transporters (the board itself also hides a job whose batch is no longer listed on chain, so it can show fewer); `active` counts the caller's `reserved`, `claimed` and `handover_pending` jobs; `completed` the caller's `completed` jobs. Jobs whose listing record is missing come last with `from` and `to` set to `null`, only when there are any. `403` (`NOT_TRANSPORTER`) for a wallet without the TRANSPORTER role. |
| `GET /me/profile` | Bearer | The caller's own profile: `{ address, roles, profile: { name, contactPhone, email, address, location, latitude, longitude, availability, details, licenseCertificate } }`. `profile.address` is the postal address. `licenseCertificate` is `{ name, sha256 }` of the participant's PDF licence certificate, or `null`. `404` if the wallet has no profile (ask the admin to register it). |
| `GET /admin/participants` | Bearer (admin) | The participant directory: `{ total, participants: [{ address, name, location, availability, licenseCertificate, roles }] }`. Optional `query` (up to 100 characters) matches part of the name, the location or the wallet address, ignoring letter case. `licenseCertificate` is `{ name, sha256 }` (download it with `GET /attachments/:sha256`) or `null`. A participant whose roles were all revoked stays in the list with `roles: []`. `403` for a non-admin. |
| `GET /admin/stats/batches` | Bearer (admin) | The number of batches at each chain stage: `{ stages: [{ stage, count }] }`, one entry per stage in chain order (`Farm`, `Mill`, `Storage`, `Exporter`, `Importer`, `Retailer`), with `0` for an empty stage. Counts every batch saved through this API by its current chain stage. `403` for a non-admin. |
| `GET /admin/stats/participants` | Bearer (admin) | Participants per on-chain role: `{ total, withoutRole, byRole: [{ role, count }] }`. `total` counts every wallet in the participant directory; `byRole` has one entry per role (`FARMER`, `TRANSPORTER`, `MILL`, `STORAGE`, `EXPORTER`, `IMPORTER`, `RETAILER`), with `0` for an empty role, and a wallet with several roles counts once for each; `withoutRole` counts the wallets that hold none (for example a revoked one). `403` for a non-admin. |
| `GET /admin/stats/delays` | Bearer (admin) | Transport delays from the delivery records (`delay_minutes`, `delay_reason`, `delay_location`): `{ deliveries, delayed, totalMinutes, averageMinutes, maxMinutes, byReason: [{ reason, count, totalMinutes }], byTransporter: [{ address, name, count, totalMinutes }] }`. `deliveries` counts every saved delivery record; a delivery counts as delayed when `delay_minutes` is a number above 0 (a number or a numeric string; anything else is ignored). `averageMinutes` is over delayed deliveries only, rounded to one decimal. Reasons are grouped without regard to letter case or surrounding spaces and shown in lower case (`unspecified` when missing), most frequent first; transporters are ordered by total minutes. All zeros and empty lists until delivery records carry the delay fields. `403` for a non-admin. |
| `GET /admin/delays` | Bearer (admin) | The delayed deliveries, newest first: `{ delays: [{ batchId, txHash, transporter, delayMinutes, delayReason, delayReasonOther, delayLocation, delayLocationOther, delayPlace, delayLatitude, delayLongitude, recordedAt }] }`, where `txHash` is the handover transaction. `delayReasonOther` and `delayLocationOther` are the text the transporter wrote when `delayReason` or `delayLocation` is `other`. `delayLocation` is the checkpoint of a checkpoint delay; any other delay has `delayPlace`, and `delayLatitude` and `delayLongitude` when a map point was saved. Values that do not apply are `null`. Optional filters: `reason` (part of the reason, any letter case, up to 100 characters), `minMinutes` (a whole number from 0) and `transporter` (a wallet address). Any invalid filter is a `400` (`invalid delay filter`, with `details`). `403` for a non-admin. |
| `GET /admin/participants/:address/events` | Bearer (admin) | The chain steps this wallet took, newest first: `{ total, events: [{ batchId, eventName, txHash, blockNumber, at, recordedAt, integrity }] }`. A step is an event where the wallet is the actor: the farmer of `BatchCreated`, the custodian of `BatchListed` and `HandoverInitiated`, the transporter of `BatchReserved` and `BatchClaimed`, the wallet that sent `ReservationReleased`, and the new custodian of `ReceiptConfirmed`. Being a destination is not a step. Only batches saved through the API are listed. `at` is the block's time; `recordedAt` is the stored record's time, or `null`. `integrity` is the per-event status of [Integrity results](#integrity-results) (`verified`, `hash_mismatch`, `metadata_mismatch`, `event_not_found_on_chain` or `unverifiable`), or `null` for a step with no stored record. Pages with `limit` and `offset`; only the batches on the page are verified. `400` for a bad address, `403` for a non-admin. |
| `GET /admin/admins` | Bearer (admin) | The registry admins, read live from the chain: `{ admins: [{ address, isOwner }] }`. Exactly one has `isOwner: true`. Not paged. `403` for a non-admin. |
| `GET /admin/role-changes` | Bearer (admin) | Every role grant and revocation on the registry, newest first, read straight from its `RoleGranted` and `RoleRevoked` events: `{ total, changes: [{ action, role, address, by, txHash, blockNumber, at }] }`. `action` is `granted` or `revoked`; `role` is the role name (`FARMER` … `RETAILER`, or `ADMIN` for the registry admin role); `address` is the wallet whose role changed and `by` the wallet that sent the transaction; `at` is the block's time as an ISO timestamp. Includes changes made outside this API, the first admin's grant at deploy time and admin handovers. Optional `address` lists one wallet's changes only (`400`, `invalid address`, for a bad address). Pages with `limit` and `offset`. `403` for a non-admin. |
| `GET /registration-applications/me` | Bearer | The caller's latest signup application: `{ application: { id, address, role, status, profile, licenseCertificate, rejectionReason, reviewedBy, createdAt, reviewedAt } }`, where `licenseCertificate` is `{ name, sha256 }` (the PDF sent with the application, downloadable from `GET /attachments/:sha256`) or `null` for applications made before it was required, or `{ application: null }` if the wallet never applied. `status` is `pending`, `approved` or `rejected`; `rejectionReason`, `reviewedBy` and `reviewedAt` are `null` until the admin reviews it. Any wallet can sign in for this, with or without roles. Submitting, approving and rejecting applications are described under Signup. |
| `GET /admin/registration-applications` | Bearer (admin) | Every signup application, newest first, in the same shape: `{ applications: [...] }`. Optional `status` (`pending`, `approved` or `rejected`) filters the list; any other value is a `400`. `403` for a non-admin. |
| `GET /me/pending` | Bearer | The caller's saved drafts (records stored before signing, so a save is not lost if the browser closes after the transaction is mined), newest first: `{ saves: [{ id, batchId, detailsType, status, txHash, failureReason, payload, createdAt, resolvedAt }] }`. `status` is `pending`, `confirmed` or `failed`; `txHash` is `null` until the draft is confirmed; `payload` is the record as it was sent. The batch prepare routes create the drafts (see Drafts under Wallet transaction workflow). |
| `GET /batches` | No | Public batch search for the admin and the consumer page, newest first: `{ batches: [{ batchId, farmer: { address, name }, oliveType, harvestDate, quantity, stage, status, recordedAt }] }`. Optional `query` (up to 100 characters) matches part of the batch id, the olive type or the farm name, ignoring letter case. Optional `stage` (`Farm`, `Mill`, `Storage`, `Exporter`, `Importer`, `Retailer`) keeps batches at that chain stage; `harvestFrom` and `harvestTo` (`YYYY-MM-DD`, inclusive) limit the harvest date. `stage` and `status` are the batch's current chain state. Only batches whose farm record was saved through this API are listed. Any invalid filter is a `400` (`invalid search`, with `details`). |
| `GET /attachments/:sha256` | No | Downloads a stored file by the SHA-256 of its bytes (64 hex characters, any letter case), with its own `Content-Type` and file name. The download is sandboxed (`Content-Security-Policy: default-src 'none'; sandbox`) and cacheable forever, since the hash fixes the content. `400` for a malformed hash, `404` for an unknown one. |

`/batches/:id/chain` returns `batchId` with the contract state: `stage`, `status` (`Claimed`, `Listed`, `Reserved` or `PendingHandover`; `Claimed` means the custodian holds the batch, a transporter after pickup or a facility after receipt), `custodian`, `destination` (the active destination), `pendingTarget`, `reservedBy` (the transporter that reserved a listed batch) and `reservedUntil` (the reservation's deadline as an ISO timestamp, or `null` when the batch is not reserved). An address field that does not apply holds the zero address. A reservation whose deadline has passed is reported as it will act on chain: `status: "Listed"`, `reservedBy` the zero address and `reservedUntil: null`. `/history` returns `{ batchId, events, participants }`. `/tx/:hash` returns `{ hash, success, blockNumber, events }`. In both, each event's `args` maps argument names to strings. `args.batchId` is the batch id's keccak256 topic hash (`0x…`), because the contract indexes the id and the log keeps only its hash; the readable id is the top-level `batchId` in `/history`. Chain state is authoritative; database rows are only off-chain details and workflow indexes.

## Profile routes

These change the caller's own record and need a bearer token. They do not involve a transaction.

| Method and path | Body | Purpose |
| --- | --- | --- |
| `PATCH /me/profile` | Any of `name`, `contactPhone`, `email`, `address`, `location`, `latitude` and `longitude`, `details`, `licenseCertificate` (at least one) | Updates the sent fields and leaves the rest. `latitude` (-90 to 90) and `longitude` (-180 to 180) are the map point of the profile's `location`: JSON numbers with at most 6 decimals, sent together, or both `null` to clear them. A sent field must not be empty or only spaces, and `email` must be a valid address. `details` is merged into the stored details key by key, then validated against the keys of every role the participant holds (see [Profile details keys](#profile-details-keys)); keys that belong to none of them are dropped. After the merge every key of every held role must be present, so a profile with missing keys must send them before any other detail can change. `licenseCertificate` (`{ name, sha256 }`) replaces the stored licence certificate: upload the PDF first with `POST /attachments`; `409` if the file is not stored, `400` if it is not a PDF, `403` if another wallet uploaded it. Returns the same shape as `GET /me/profile`. `422` for an invalid field. `availability` is not accepted here. |
| `PATCH /me/availability` | `{ "availability": "available" \| "unavailable" }` | Sets availability. Returns `{ address, availability }`. `422` for any other value. See below for what it affects. |

### Categories

These fields take one code from a fixed list instead of free text; any other value, including a different letter case, is a `422`. `GET /categories` (no token) returns every list with an English and an Arabic label:

```json
{ "categories": { "olive_type": { "otherField": "olive_type_other", "values": [{ "code": "nabali", "en": "Nabali", "ar": "نبالي" }] } } }
```

Build the dropdowns from it and show the label in the page's language; the record stores and hashes the code, so send the same code to the prepare route and to the save route.

**Other:** a list with `other` has an `otherField` (`null` for the others). When `other` is picked, that field is required and holds what the user typed (trimmed, 1 to 255 characters); when another code is picked, sending it is a `422`. For `destinationMarkets` the text is required when the list includes `other`.

| Field | Where | Codes | Other text |
| --- | --- | --- | --- |
| `olive_type` | farm record | `nabali`, `nabali_mohassan`, `souri`, `k18`, `rumi`, `other` | `olive_type_other` |
| `cultivation_method` | farm record | `traditional_rain_fed`, `organic`, `intensive`, `other` | `cultivation_method_other` |
| `irrigation_method` | farm record | `rain_fed`, `drip`, `supplementary`, `other` | `irrigation_method_other` |
| `harvesting_method` | farm record | `hand_picked`, `hand_picked_nets`, `mechanical_combs`, `mechanical_shaker`, `other` | `harvesting_method_other` |
| `pickup_condition`, `arrival_condition`, `product_condition` | olive pickup, mill receipt, every receipt and listing that has it | `good`, `acceptable`, `poor` | |
| `olive_condition` | olive pickup and delivery | `fresh`, `slightly_bruised`, `partly_damaged` | |
| `oil_condition` | oil pickup and delivery | `clear`, `cloudy`, `sediment` | |
| `packaging_condition` | oil transport records, storage, exporter and importer listings | `sealed_intact`, `minor_damage`, `damaged_leaking` | |
| `delay_reason` | delivery records | `checkpoint`, `road_closure`, `truck_breakdown`, `weather`, `traffic`, `other` | `delay_reason_other` |
| `delay_location` | delivery records, only with `delay_reason` `checkpoint` | `huwwara`, `zatara`, `qalandia`, `container`, `beit_furik`, `jaba`, `deir_sharaf`, `other` | `delay_location_other` |
| `olive_quality` | mill receipt | `premium`, `grade_a`, `grade_b`, `grade_c` | |
| `storage_condition` | mill receipt | `cool_ventilated_hall`, `shaded_area`, `open_air` | |
| `extraction_method` | mill listing | `cold_press`, `two_phase`, `three_phase`, `traditional_stone_press`, `other` | `extraction_method_other` |
| `oil_quality` | mill listing | `extra_virgin`, `virgin`, `ordinary_virgin`, `lampante` (IOC grades) | |
| `packaging_type` | mill listing, optional, next to the free text `packaging_details` | `tin_16l`, `glass_bottles`, `plastic_jerrycans`, `bulk_tank`, `other` | `packaging_type_other` |
| `businessType` | retailer profile `details` | `supermarket`, `grocery`, `specialty_store`, `online_shop`, `wholesaler`, `other` | `businessTypeOther` |
| `destinationMarkets` | exporter profile `details`, a list | `jordan`, `gulf`, `europe`, `north_america`, `other` | `destinationMarketsOther` |

In a record, the other text fields and `packaging_type` are saved and returned in its `details` and are part of the record hash when set (see the record fields under the record routes), so `/verify` covers them.

In a profile, sending a category with `PATCH /me/profile` drops its stored other text unless the text is sent again, so changing `businessType` from `other` to `grocery` needs no extra step.

The farm record's `location` is free text, like a profile's, with its map point in `latitude` and `longitude` (see the farm fields under the record routes). A participant profile's own `location` is free text too, since importers and retailers can be outside Palestine; its map point goes in the profile's `latitude` and `longitude`. Records saved before the categories keep their old text, and `/verify` still checks them against their original hash; searches and statistics then see both the old text and the new codes.

### Profile details keys

`details` holds the role-specific profile fields. Keys are camelCase, and that is final. Every key of the role is required and must not be empty or only spaces; a missing or blank key is a `422`. Text fields are strings; a capacity is a number or a numeric string greater than 0.

| Role | Keys |
| --- | --- |
| FARMER | `certificationDetails` |
| TRANSPORTER | `vehicleDetails`, `licenseDetails` |
| MILL | `processingCapacity`, `certificationDetails` |
| STORAGE | `storageCapacity`, `storageConditions`, `certificationDetails` |
| EXPORTER | `exportLicenseDetails`, `destinationMarkets` (a non-empty list of distinct markets, such as `["jordan", "gulf"]`; see [Categories](#categories)), plus `destinationMarketsOther` when the list includes `other` |
| IMPORTER | `importLicenseDetails`, `distributionDetails` |
| RETAILER | `retailLicenseDetails`, `businessType` (a category, see [Categories](#categories)), plus `businessTypeOther` when it is `other` |

With `PATCH /me/profile`, a wallet with several roles may use the keys of all of them. When the admin registers a participant, `profile.details` is checked against the role being registered, then merged into the stored `details` key by key, so registering a second role keeps the keys of the first. A `businessType` or `destinationMarkets` sent without its other text drops the stored other text, as in `PATCH /me/profile`.

There are no name keys in `details`. `profile.name` is the participant's farm, company, facility or business name, for every role, and it is what every route shows. The old keys `farmName`, `companyName`, `facilityName` and `businessName` were removed on 2026-12-16: a request that still sends them is not refused, the keys are dropped, and stored profiles no longer have them.

### Job reservation

A transporter reserves an open job before driving to the facility, and signs the claim (`claimBatch`) at pickup. A job moves `available` → `reserved` → `claimed` → `handover_pending` → `completed`, and a reserved job can be released back to `available`. Reserving and releasing are chain transactions (`reserveBatch`, `releaseBatch`) with no record to save, so the flow is prepare, sign, then post the transaction hash. Only the transporter who reserved a batch can claim it, and only that transporter can release it. A reservation lasts 48 hours (the contract's `RESERVATION_TTL`). Until its deadline the reserver can release it; the facility that listed the batch cannot. From the deadline on, the reserver can no longer claim the batch, and any other transporter can reserve it straight away, with no release needed: the chain routes report it as `Listed`, and `prepare-reserve` and `reserve` accept the job even though it is still `reserved` in the database (the reserve transaction then also emits `ReservationReleased` for the old reservation). A transporter whose reservation ended without a pickup, whether it expired or the transporter released it, cannot reserve that batch again while it is at the same stage (`RESERVATION_BLOCKED`). The block ends by itself when the next facility confirms receipt and the batch moves to its next stage; the contract's `isReservationBlocked(batchId, transporter)` tells whether a transporter is blocked at the current stage. Such a transporter can still reserve other batches, and one who picked the batch up is not blocked. Every `RECONCILE_INTERVAL_MS` the backend puts back on the job board each `reserved` job whose batch the chain shows as listed by the job's source (an expired reservation, or a release that was never saved), so a job may become `available` before a late release save arrives. The job id is a positive integer; anything else is a `400` (`invalid job id`).

| Method and path | Body | Purpose |
| --- | --- | --- |
| `POST /transporter-jobs/:id/prepare-reserve` | None | Prepares `reserveBatch` for the job's batch. Returns `{ id, batchId, transaction, reservedUntil }`, where `reservedUntil` is the expected deadline (now plus 48 hours); the exact one is in the mined `BatchReserved` event and in `/batches/:id/chain`. A job whose reservation expired on chain can be reserved by another transporter. `403` if the caller does not hold the TRANSPORTER role, `404` for an unknown job, and `409` if the caller is marked unavailable (`transporter is marked unavailable`), the job is not available (`job is not available`, also when another transporter reserved it first and the reservation has not expired), the batch is not listed for pickup on chain (`batch not listed for pickup`), an earlier reservation of this batch by the caller at its current stage ended without a pickup (`RESERVATION_BLOCKED`, `transporter already gave up this batch`), or the batch is no longer listed by the facility that posted this job (`batch is no longer listed by this job's source`). |
| `POST /transporter-jobs/:id/reserve` | `{ txHash }` | After the wallet sends the transaction: checks the mined `BatchReserved` event for the job's batch with the caller as `transporter`, and that the chain still shows the caller's reservation, then marks the job `reserved` for the caller with `reservedAt` (the time of this save). For a job whose reservation expired, the transaction must also hold the `ReservationReleased` event of the old reservation; the old reservation is freed and the new one saved together. Returns the job in the `GET /transporter-jobs` shape. `403` without the TRANSPORTER role, `422` for a bad body, `404` if the transaction is missing, failed or has no such event (`tx not found or has no BatchReserved event for this batch`), and `409` if the job is not available, the event was sent by another wallet (`reserve event was not submitted by caller`), the chain no longer shows the caller's reservation (`batch is not reserved by caller on chain`), or the transaction was already saved (`reservation already recorded off-chain`). |
| `POST /transporter-jobs/:id/prepare-release` | None | Prepares `releaseBatch`. Only for the transporter who holds the reservation. Returns `{ id, batchId, transaction }`. `404` for an unknown job, `409` if the job is not reserved (`job is not reserved`) or the batch is not reserved on chain (`batch not reserved`), and `403` for any other caller, the facility that listed the batch included (`caller cannot release this reservation`). |
| `DELETE /transporter-jobs/:id/reserve` | `{ txHash }` | Checks the mined `ReservationReleased` event for the job's batch with the caller as `releasedBy`, then puts the job back to `available` with `reservedAt: null`. Returns the job. `422` for a bad body, If the job is already `available`, the release is already recorded and the job is returned unchanged. `404` if the transaction has no such event, `403` if another wallet sent it (`release event was not submitted by caller`), and `409` if the job has moved on (`job is not reserved`), the chain shows that transporter reserved the batch again after this release (`batch was reserved again by that transporter`), or the event's transporter is not the one the job is reserved for (`job is not reserved by that transporter`). |

`POST /batches/prepare-claim` then requires the caller's reservation: `409` with `batch not reserved for pickup` when nobody has reserved the batch, `batch reserved by another transporter` otherwise, and `no open transporter job for this batch` when the database has no open job for it. The claim save moves the reserved job to `claimed`. If the reserve save never arrived (the job is still `available` in the database while the chain shows the reservation), the claim still works and takes the job. A facility's listing save (`mill-outgoing`, `storage-outgoing`, `exporter-outgoing`, `importer-outgoing`) also goes through while the batch is reserved.

### File storage

Files are stored by the API and named by the SHA-256 of their bytes. That hash is what a batch record's `attachments` list carries, and what the `licenseCertificate` of a signup application carries.

| Method and path | Body | Purpose |
| --- | --- | --- |
| `POST /attachments` | The file's bytes as the raw body, with its `Content-Type` (`application/pdf`, `image/png`, `image/jpeg` or `image/webp`) and an optional `X-File-Name` header (URL-encoded, so Arabic names work) | Stores the file and returns `{ sha256, contentType, size, fileName }`: `201` for a new file, `200` if the same bytes were already stored (the first copy and its name are kept). The server computes the hash itself, and checks that the first bytes match the declared type. `401` without a token, `403` for a wallet with no role that sends anything other than a PDF (a wallet without a role may upload only its PDF licence certificate, to send with its application), `400` for an empty body or a badly encoded name, `413` over 5 MB, `415` for another type or content that does not match its type. |

Download a stored file with `GET /attachments/:sha256` (see Read routes).

### What availability does

A participant counts as available unless they set `unavailable`; a profile that never set a value is available.

- `GET /destinations` and `GET /batches/:id/destinations` leave out unavailable participants.
- `POST /batches/prepare`, `/batches/prepare-listing`, `/batches/prepare-storage-listing`, `/batches/prepare-exporter-listing` and `/batches/prepare-importer-listing` return `409` (`destination is marked unavailable`) if the chosen destination is unavailable.
- `POST /transporter-jobs/:id/prepare-reserve` and `POST /batches/prepare-claim` return `409` (`transporter is marked unavailable`) for an unavailable transporter. They can still see the job board and release a reservation.
- `POST /batches/prepare-listing` returns `409` (`no mill intake recorded off-chain for this batch yet`) until the mill's intake record is saved, like the storage, exporter and importer listings.
- Delivering a batch that is already in transit is never blocked: `prepare-handover` and the facility's receipt work whatever the availability, because the delivery has already happened.

## Signup

A wallet with no role can ask to join. Any signed-in wallet submits one application for one role; the admin then grants the role on chain (prepare, sign, confirm, like the admin role change) or rejects the application. Approval saves the participant profile from the application. Every route returns `{ application }` in the `GET /registration-applications/me` shape, except `prepare-approval`, which returns the prepared transaction in the `POST /admin/participants/prepare-role-change` shape.

| Method and path | Auth | Body | Purpose |
| --- | --- | --- | --- |
| `POST /registration-applications` | Bearer | `{ role, profile, licenseCertificate }` | Submits an application (`201`). `licenseCertificate` is required: `{ name, sha256 }` of a PDF the same wallet uploaded with `POST /attachments`; `409` (`licence certificate file is not stored`) if no such file is stored, `400` (`licence certificate must be a PDF`) for another type, `403` (`licence certificate was uploaded by another wallet`) for a file another wallet uploaded. `role` is one of `FARMER`, `TRANSPORTER`, `MILL`, `STORAGE`, `EXPORTER`, `IMPORTER`, `RETAILER`; `profile` is the registration profile of `confirm-role-change` (`name`, `contactPhone`, `email`, `address`, `location` and role `details` required and non-empty, `availability` and the map point `latitude` and `longitude` optional (numbers only, no `null` here), the point saved with the profile when the application is approved; `details` must hold every key of the role, `422` if anything is missing or invalid). `409` if the wallet already holds the role (`wallet already has this role`) or already has a pending application (`an application is already pending for this wallet`). After a rejection the wallet may apply again. |
| `POST /admin/registration-applications/:id/prepare-approval` | Bearer (admin) | None | Prepares the registry transaction that grants the applicant the role, after checking that the application's licence certificate is still a stored PDF. `403` for a non-admin, `404` for an unknown application, `409` if it is not pending (`application is already approved` or `application is already rejected`) or the wallet already holds the role. |
| `POST /admin/registration-applications/:id/approve` | Bearer (admin) | `{ txHash }` | After the admin's wallet sends the transaction: checks the mined `RoleGranted` event like `confirm-role-change`, saves the profile and the licence certificate from the application and marks it `approved` with `reviewedBy`. Same errors as `prepare-approval`, plus those of `confirm-role-change`. Calling it again after a failure is safe. |
| `POST /admin/registration-applications/:id/reject` | Bearer (admin) | `{ reason }` (1 to 1000 characters) | Marks the application `rejected` with `rejectionReason` and `reviewedBy`. No transaction. `403`, `404` and `409` as above. |

The application id is a positive integer; anything else is a `400` (`invalid application id`).

## Wallet transaction workflow

The API does not hold participant wallet keys and does not submit these workflow transactions on the user's behalf. A client first requests a prepared transaction, asks the connected wallet to sign and send it, then posts the resulting transaction hash to the matching record endpoint. Preparation responses include a `transaction` object with `to`, encoded `data`, `value: "0x0"`, `from` (the caller's wallet), `chainId` (a number) and `gas` (a hex gas estimate); clients can pass these fields to their wallet (ethers calls the gas field `gasLimit`). Before answering, every prepare route runs the transaction against the chain as the caller. If it would revert, the route returns `409` with `transaction would fail: <contract reason>` (for example `transaction would fail: BatchCustody: caller is not a farmer`), so the wallet never asks the user to sign a transaction that cannot succeed. The API validates caller permissions and workflow state during preparation and verifies the mined event and record hash when saving details.

### Prepare contract calls

All routes in this table require a bearer token and a JSON body. Successful responses include the encoded transaction under `transaction` and usually the computed `dataHash`.

| Method and path | Body fields | Contract action |
| --- | --- | --- |
| `POST /batches/prepare` | `batchId`, `destinationAddress`, farm record fields | Creates a batch (`createBatch`). |
| `POST /batches/prepare-listing` | `batchId`, `destinationAddress`, mill oil record fields | Mill lists the batch for pickup (`postForPickup`). |
| `POST /batches/prepare-storage-listing` | `batchId`, `destinationAddress`, storage outgoing record fields | Storage lists a batch for pickup (`postForPickup`). |
| `POST /batches/prepare-exporter-listing` | `batchId`, `destinationAddress`, exporter outgoing record fields | Exporter lists the batch for pickup (`postForPickup`). |
| `POST /batches/prepare-importer-listing` | `batchId`, `destinationAddress`, importer outgoing record fields | Importer lists the batch for pickup (`postForPickup`). |
| `POST /transporter-jobs/:id/prepare-reserve` | None | Transporter reserves the job's batch (`reserveBatch`). See [Job reservation](#job-reservation). |
| `POST /transporter-jobs/:id/prepare-release` | None | The reserver releases the reservation (`releaseBatch`). |
| `POST /batches/prepare-claim` | `batchId` and pickup record fields (no `txHash`; that only exists after the wallet sends the transaction) | Transporter claims the job they reserved (`claimBatch`). |
| `POST /batches/prepare-handover` | `batchId`, `targetAddress`, delivery record fields (no `txHash`) | Transporter starts the handover (`initiateHandover`). Target must match the job destination. |
| `POST /batches/prepare-receipt` | `batchId` and receipt record fields for the current stage | Destination confirms receipt (`confirmReceipt`). |
| `POST /admin/admins/prepare-change` | `address`, `action` (`add` or `remove`) | The registry owner prepares adding (`grantRole`) or removing (`revokeRole`) an admin; an admin who is not the owner can only `remove` their own address, to step down (`renounceRole`). Returns `{ address, action, transaction }`. There is no confirm route: nothing is saved in the database, so once the transaction is mined, read `GET /admin/admins` again. `403` for a non-admin (`NOT_ADMIN`) or an admin who is not the owner (`NOT_OWNER`), `409` if the wallet is already an admin (`ALREADY_ADMIN`), is not an admin (`DOES_NOT_HAVE_ROLE`) or is the owner (`OWNER_CANNOT_BE_REMOVED`), and `422` for a bad body. Ownership itself is transferred on the contract (`transferOwnership`, then `acceptOwnership` by the new owner), not through this API. |
| `POST /admin/participants/prepare-role-change` | `address`, `role`, `action` (`register` or `revoke`), optional `licenseCertificate` (`{ name, sha256 }`) | Registry admin prepares a participant role grant or revoke. When a registration sends `licenseCertificate`, it is checked before the transaction is built: `409` if the file is not stored, `400` if it is not a PDF. Send the same certificate in the confirm `profile`. |

Quantity warnings before signing: `prepare-claim`, `prepare-handover` and `prepare-receipt` also return `quantityWarnings`, the warnings the new record would add to its leg, compared with the records already saved (see [Integrity results](#integrity-results)): `picked_up_vs_listed` for a pickup, `delivered_vs_picked_up` for a delivery, `received_vs_delivered` for a receipt. It is `[]` when the quantity fits. A warning never blocks the route, so the client can show it and let the user correct the quantity or sign anyway. In a warning the new record is `later`, with `txHash` `""` because it has no transaction yet. The same difference shows in `/verify` once the record is saved.

Drafts: before answering, every batch prepare route above (not the role change, and not the reservation routes, which have no record) saves the record as a draft for the caller, with its `dataHash` (`GET /me/pending` lists them as `pending`). The draft is saved only after the transaction passes the simulation; if it cannot be saved, the route returns `500` (`draft save failed`) and no transaction. When the matching save route succeeds, the caller's draft with the same batch and `dataHash` becomes `confirmed`, with the transaction hash. Saving works the same without a draft.

If the save call never arrives (for example the browser closed after the transaction was mined), the backend saves the details itself: every `RECONCILE_INTERVAL_MS` (default 30000; `0` turns it off) it looks for each pending draft's mined event (same batch, `dataHash` and wallet), runs the same checks on the mined transaction as the save route, saves the details and marks the draft `confirmed`. It does not check the current chain state, because the batch may have moved on since. A draft with no matching event, or whose save keeps failing, becomes `failed` with a `failureReason` after `PENDING_SAVE_MAX_AGE_HOURS` (default 24). A later save call for a record that is already saved returns `409`.

Every record field listed below is required, except `notes`, `farm_notes`, `attachments` and the delay fields. A required text field must not be empty or only spaces; a missing or blank field is a `422`, on the prepare route and on the save route alike. Quantity fields (`quantity`, `quantity_received`, `quantity_shipped`, `quantity_released`, `quantity_picked_up`, `quantity_delivered`, `output_quantity`) accept a number or a numeric string greater than 0 with at most two decimals (`""`, `0`, negatives, non-numbers and values such as `12.505` are a `422`), and are written with two decimals before hashing, so `12.5`, `"12.5"` and `"12.50"` produce the same hash and every saved digit is covered by it. `expected_duration` is a whole number above 0. The field names are snake_case because they are part of the canonical hash input.

- Farm: `harvest_date`, `location`, `olive_type`, `quantity`, `cultivation_method`, `irrigation_method`, `fertilizer_details`, `pesticide_details`, `harvesting_method`, `quality_details`, `farm_notes`. `location` is free text up to 255 characters that must not be empty or only spaces; it is saved exactly as sent. Optional with them: `latitude` (-90 to 90) and `longitude` (-180 to 180), both JSON numbers in WGS84 with at most 6 decimals and sent together or not at all (`422` on the missing one). They are saved with the record and returned wherever the farm record's `details` are (`/history`, `/verify`, the job board's `outgoingDetails`). With `other` in `olive_type`, `cultivation_method`, `irrigation_method` or `harvesting_method`, send its `_other` text (see [Categories](#categories)). The coordinates and the four other texts are hashed after the fields above, in the order `latitude`, `longitude`, `olive_type_other`, `cultivation_method_other`, `irrigation_method_other`, `harvesting_method_other`, and only when at least one of them is set, so a farm record without them hashes as it did before they existed.
- Mill outgoing: `pressing_date`, `extraction_method`, `output_quantity`, `oil_quality`, `packaging_details`, `qr_code_reference`, `notes`. Optional: `packaging_type`; and `extraction_method_other` or `packaging_type_other` when that field is `other`. These three are hashed after the fields above, in the order `packaging_type`, `packaging_type_other`, `extraction_method_other`, and only when at least one of them is set.
- Storage outgoing: `quantity_released`, `storage_end_date`, `product_condition`, `packaging_condition`, `loading_details`, `notes`.
- Transport pickup: `truck_details`, `quantity_picked_up`, `loading_details`, `transport_conditions`, `notes`, and `pickup_condition` plus `olive_condition` for olives, or `oil_condition` plus `packaging_condition` for oil.
- Transport delivery: `quantity_delivered`, `unloading_details`, `transport_conditions`, `notes`, `delay_minutes`, `delay_reason`, `delay_location`, `delay_place`, `delay_latitude`, `delay_longitude`, plus `olive_condition` for olives, or `oil_condition` and `packaging_condition` for oil. `delay_minutes` is a whole number of 0 or more; `delay_reason` and `delay_location` are categories (see [Categories](#categories)), with `delay_reason_other` and `delay_location_other` when they are `other`. When `delay_minutes` is above 0, `delay_reason` is required, and so is `delay_location` when the reason is `checkpoint`. With any other reason, `delay_place` is required instead: free text up to 255 characters for where the delay happened, with an optional map point in `delay_latitude` and `delay_longitude`, under the same rules as the farm's `location`, `latitude` and `longitude`. `delay_location` is refused (`422`) unless the reason is `checkpoint`, and the three place fields are refused with `checkpoint` or without a reason. The place fields are added to the hash as a last group of their own, only when at least one of them is set, so earlier deliveries keep their hash. The three delay fields are added to the hash only when at least one of them is set, so a delivery without them hashes as it did before they existed; after them, `delay_reason_other` and `delay_location_other` are added the same way, as a group of their own.
- Mill receipt (olive intake): `arrival_condition`, `quantity_received`, `olive_quality`, `storage_condition`, `notes`.
- Storage receipt: `quantity_received`, `storage_start_date`, integer `expected_duration` (in days), `conditions`, `product_condition`, `notes`.
- Exporter receipt: `quantity_received`, `shipment_arrival_details`, `received_product_details`, `product_condition`, `notes`.
- Exporter outgoing: `quantity_shipped`, `shipment_details`, `product_condition`, `packaging_condition`, `notes`.
- Importer receipt: `quantity_received`, `shipment_arrival_details`, `received_product_details`, `product_condition`, `notes`.
- Importer outgoing: `quantity_shipped`, `shipment_details`, `product_condition`, `packaging_condition`, `notes`.
- Retailer receipt: `quantity_received`, `final_receipt_details`, `product_condition`, `notes`.

Every record above also accepts an optional `attachments` list: up to 10 items `{ name, sha256 }`, where `name` is 1 to 255 characters and `sha256` is the SHA-256 hash of the file's bytes as 64 hex characters without `0x`. A file may not appear twice, and anything else is a `422`. The list is part of the hashed record, so send the same list to the prepare route and to the save route (the order and the letter case of `sha256` do not matter). A record without attachments, or with an empty list, hashes as it did before. `/batches/:id/verify` detects a changed list as a `hash_mismatch`. Upload each file first with `POST /attachments` (see [File storage](#file-storage)), which returns its `sha256`, and put that hash in the list. Every prepare route for a record answers `409` (`attachment file is not stored: <sha256>`) when a listed file was not uploaded, and `403` (`attachment was uploaded by another wallet: <sha256>`) when the wallet that first uploaded it is not the caller, so a record can only cite files its own signer uploaded. Files are stored once per hash and keep their first uploader: if another wallet already uploaded the exact same bytes, the caller cannot use that file. `/verify` also recomputes the hash of each stored file (see [Integrity results](#integrity-results)).

The admin role preparation body is `{ "address": "0x…", "role": "FARMER|MILL|TRANSPORTER|STORAGE|EXPORTER|IMPORTER|RETAILER", "action": "register|revoke" }`. Exact supported role names are defined by the contract registry.

### Save records after submitting transactions

These routes require a bearer token. The `txHash` must refer to a successful on chain transaction containing the expected event and the hash of the submitted record.

| Method and path | Purpose |
| --- | --- |
| `POST /batches` | Save farm details after batch creation. Body contains `txHash`, `batchId`, and the farm record fields above. |
| `POST /transporter-jobs/:id/reserve` | Mark the job reserved after `reserveBatch`. Body: `txHash` only. Returns `200` with the job, not `201`. See [Job reservation](#job-reservation). |
| `DELETE /transporter-jobs/:id/reserve` | Put the job back to available after `releaseBatch`. Body: `txHash` only. Returns `200` with the job. |
| `POST /batches/:id/transporter-claim` | Save pickup details after a transporter claim. Body: `txHash` and the applicable olive or oil pickup fields. |
| `POST /batches/:id/transporter-handover` | Save delivery details after handover initiation. Body: `txHash` and the applicable olive or oil delivery fields. |
| `POST /batches/:id/receipt` | Save storage, exporter, importer, or retailer receipt details. Body: `txHash` and the receipt fields for the batch's current stage. A batch at the Mill stage is a `409` (`RECEIPT_NOT_DEFINED_FOR_STAGE`): the mill saves its receipt with `/mill-intake`. |
| `POST /batches/:id/mill-intake` | Save mill's olive intake details. Body: `txHash` and mill receipt fields. |
| `POST /batches/:id/mill-outgoing` | Save mill's oil production details after listing. Body: `txHash` and mill outgoing fields. |
| `POST /batches/:id/storage-outgoing` | Save storage outgoing details after listing. Body: `txHash` and storage outgoing fields. |
| `POST /batches/:id/exporter-outgoing` | Save exporter outgoing details after listing. Body: `txHash` and exporter outgoing fields. |
| `POST /batches/:id/importer-outgoing` | Save importer outgoing details after listing. Body: `txHash` and importer outgoing fields. |
| `POST /admin/participants/confirm-role-change` | Confirm a submitted role transaction. Body for registration includes `address`, `role`, `action: "register"`, `txHash`, and `profile`; revocation omits `profile`. Registration profile requires `name`, `contactPhone`, `email`, `address`, `location` and the role's `details` with every key of that role (see [Profile details keys](#profile-details-keys)), all non-empty; `availability`, `licenseCertificate` (`{ name, sha256 }` of a PDF uploaded with `POST /attachments`) and the map point `latitude` and `longitude` are optional. The map point takes the same values as in `PATCH /me/profile`, and both coordinates are sent together or not at all (`422` otherwise): numbers save a new point, `null` for both removes the stored one, and without them the stored point is kept. A sent `licenseCertificate` replaces the stored one (`409` if the file is not stored, `400` if it is not a PDF); without it the stored one is kept. `details` are merged into any stored `details` key by key (a key sent again replaces the stored value; other stored keys are kept, except the other text of a `businessType` or `destinationMarkets` sent without it). |

Record saving can return `409` if the chain event, caller, current batch state, destination, record hash, or corresponding off chain workflow state does not match, or if the record was already saved. Saving the same transaction a second time is `409` with `RECORD_ALREADY_RECORDED` (`BATCH_ALREADY_RECORDED` for the farm record) while the batch is still in the chain state that save expects; once the batch has moved on, the chain state error comes first. Record details are not saved until validation succeeds.

Transaction hashes are accepted in any letter case and are stored and returned in lower case.

## Integrity results

`GET /batches/:id/verify` returns an overall `integrityStatus` and an `integrity` object for each stored event. Per-event statuses include:

- `verified`: stored details hash matches the expected on chain event hash.
- `hash_mismatch`: details were found but their computed hash differs.
- `metadata_mismatch`: stored event metadata names an unexpected contract event.
- `event_not_found_on_chain`: transaction or expected event could not be found.
- `unverifiable`: no hash definition exists for that event type, or its payload version is unsupported.

Each event also has `attachments`, one `{ name, sha256, status }` per file in its record (an empty list when it has none). `status` is:

- `verified`: the stored file's bytes still have this SHA-256 hash.
- `mismatch`: the stored file's bytes were changed.
- `missing`: no file with this hash is stored.

`missingRecords` lists the batch's chain events that carry a data hash (`BatchCreated`, `BatchListed`, `BatchClaimed`, `HandoverInitiated`, `ReceiptConfirmed`, with a hash that is not zero) but have no saved record with the same transaction hash: `[{ txHash, contractEvent, blockNumber }]`, empty when every hashed step is saved.

The overall status is `mismatch` when a hash or metadata mismatch exists or a stored file was changed; otherwise it is `verified` only when every stored event and every attachment verifies and `missingRecords` is empty, and `incomplete` in every other case (including when there are no stored details a file is missing, or a hashed chain step was never saved). `POST /batches/verify` returns the same overall status.

The response also has `warnings`, a list of quantity differences along the journey. They never change `integrityStatus` and never block a save. The stored records are put in chain order and split into legs (`Farm → Mill`, `Mill → Storage`, `Storage → Exporter`, `Exporter → Importer`, `Importer → Retailer`). Each leg starts at the sender's listing (`quantity`, `output_quantity`, `quantity_released` or `quantity_shipped`), followed by the transporter's `quantity_picked_up` and `quantity_delivered` and the receiver's `quantity_received`. Each leg is checked three ways:

- `picked_up_vs_listed`: more was picked up than was listed, or more than 1% less than the listed quantity.
- `delivered_vs_picked_up`: delivered differs from picked up by more than 1% of the picked up quantity.
- `received_vs_delivered`: received differs from delivered by more than 1% of the delivered quantity.

A check is skipped when either quantity is missing or not a number. The prepare routes run the same checks on a record before it is signed (`quantityWarnings`). Quantities are never compared across the mill's pressing (olives in, oil out) or inside a facility. Each warning is `{ type: "quantity_mismatch", leg, check, earlier, later }`, where `earlier` and `later` are `{ detailsType, field, value, txHash }` and `value` has two decimal places.

## Example

Get a nonce and log in (sign the `message` using the wallet):

```sh
curl -X POST http://localhost:3000/auth/nonce \
  -H 'Content-Type: application/json' \
  -d '{"address":"0xYourWalletAddress"}'
```

Then call a protected endpoint with the resulting token:

```sh
curl http://localhost:3000/batches/RAM-2026-Q2LF/destinations \
  -H 'Authorization: Bearer <token>'
```

## Implementation notes

- Route paths are registered in `src/app.js` (the server starts from `src/server.js`) and defined in `src/api/routes/`; request validation lives in `src/validation/`.
- Contract reads and transaction event decoding use the configured RPC connection and generated ABIs.
- Contract events are read straight from the chain on every request, from `DEPLOY_BLOCK` to the latest block, in pages of `LOG_BLOCK_RANGE` blocks. `GET /batches/:id/history`, `GET /me/batches`, `GET /me/batches/created` and the draft reconciler read events this way, so a just-mined transaction is always included. The time of these reads grows with the number of blocks since `DEPLOY_BLOCK`, so set it to the block the contracts were deployed in.
- Off chain details are inserted into PostgreSQL only after the API validates the matching on chain transaction and hash.
- The batch list and the transporter jobs can be rebuilt from the contract events with `npm run db:rebuild` in `backend/` (record details cannot; see the README). Job ids change after a rebuild, so a client should not keep them beyond the current page.
- The API has no versioned `/api` prefix.
