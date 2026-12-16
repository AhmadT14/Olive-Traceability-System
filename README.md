# Olive Traceability System

A blockchain-based system that follows Palestinian olive products from the farm to the retailer, so that anyone can check where a batch came from and whether its records were changed.

This is the **graduation project** "Blockchain-Based Traceability System for the Palestinian Olive Oil Supply Chain".

|               |                                                                                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| University    | Palestine Technical University – Kadoorie                                                                                                       |
| Department    | Computer Systems Engineering, College of Engineering and Technology                                                                             |
| Supervisor    | Dr. Anas Melhem                                                                                                                                 |
| Team          | Ahmad Tayeh (smart contracts and the chain side of the backend), Basil Droubi (database and the rest of the backend), Bayan Safarini (frontend) |
| Academic year | _TODO_                                                                                                                                          |

> **Project status: in progress.** The [Progress](#progress) section lists what is finished and what remains. This README will be updated when the project is complete.

## Contents

- [The problem](#the-problem)
- [Our solution](#our-solution)
- [Who uses the system](#who-uses-the-system)
- [The journey of a batch](#the-journey-of-a-batch)
- [How records are verified](#how-records-are-verified)
- [Architecture](#architecture)
- [Technologies](#technologies)
- [Progress](#progress)
- [Limitations](#limitations)
- [Repository layout](#repository-layout)
- [Requirements](#requirements)
- [Local development setup](#local-development-setup)
- [Daily workflow](#daily-workflow)
- [Run the applications directly](#run-the-applications-directly)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## The problem

Olive oil passes through many hands before it reaches the buyer. When each party keeps its own records, it is hard to:

- know the origin of a product and everyone who handled it,
- notice that a record was changed afterwards,
- find which step is responsible when something goes wrong.

In Palestine, checkpoints, movement barriers and damaged roads also delay transport, and these delays are usually not recorded anywhere that the other parties or the buyer can see. Together, these problems make it easier to sell oil under a false origin and harder to protect the reputation of good Palestinian oil.

## Our solution

The important steps of a batch are recorded on a blockchain through smart contracts. Each participant signs these steps with their own wallet. The full record details stay in a normal database, and the blockchain keeps a **hash** (a digital fingerprint) of each record. If a stored record changes, its fingerprint no longer matches the one on the chain.

This combines the two: the database is practical for storing and reading details, and the blockchain gives a shared history that the database owner cannot quietly rewrite.

A matching hash shows that a record did not change after it was submitted. It cannot prove that what the participant entered was true in the first place.

## Who uses the system

| Role        | What they do                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| Farmer      | Creates a batch with its harvest details and chooses the mill                                               |
| Mill        | Receives the olives, records pressing and bottling, prints the QR code label, then lists the oil for pickup |
| Transporter | Reserves, picks up and delivers batches between the other parties                                           |
| Storage     | Receives the batch, stores it and sends it on                                                               |
| Exporter    | Receives the batch and sends it to the importer                                                             |
| Importer    | Receives the batch and sends it to the retailer                                                             |
| Retailer    | Checks the history, then receives the batch (the last stage)                                                |
| Admin       | Registers participants, reviews role applications and revokes roles                                         |
| Consumer    | Scans the QR code or enters the batch code to see the history, without signing in                           |

## The journey of a batch

```mermaid
flowchart LR
    Farm --> Mill --> Storage --> Exporter --> Importer --> Retailer
```

A transporter moves the batch between each two stages:

1. **List:** the current holder lists the batch for pickup, with its next destination.
2. **Reserve:** a transporter reserves it. A reservation lasts 48 hours and can be released.
3. **Claim:** the transporter picks the batch up and takes custody.
4. **Hand over:** the transporter hands it to the named receiver.
5. **Confirm:** the receiver confirms receipt. The contract checks that the receiver's role matches the next stage.

A new batch is listed for its first pickup when the farmer creates it.

## How records are verified

1. The user fills in the details. The backend checks them, calculates the hash (Keccak-256), simulates the transaction and saves a draft.
2. The user signs the transaction with their own wallet. Private keys never reach the backend.
3. After the transaction is mined, the backend checks it on the chain and stores the details.
4. To verify a batch later, the backend recalculates the hash of each stored record and compares it with the hash on the chain.

| Result       | Meaning                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------- |
| `verified`   | Every stored record matches                                                               |
| `mismatch`   | A record was changed                                                                      |
| `incomplete` | A check could not be completed, for example when no record was saved                      |

## Architecture

```mermaid
flowchart LR
    User[User and wallet] --> Frontend[React frontend]
    Frontend --> API[Backend API]
    User -->|signed transactions| Chain[Smart contracts]
    API -->|reads and checks| Chain
    API --> DB[(PostgreSQL)]
    API --> Redis[(Redis)]
```

- **Smart contracts:** `ParticipantRegistry` holds the roles. `BatchCustody` holds each batch's stage, holder and destination, and emits events with the record hashes.
- **Backend:** prepares transactions, checks mined ones, verifies records and serves the API. The chain decides who holds a batch and its stage.
- **PostgreSQL:** record details, licence certificates, profiles and transporter jobs.
- **Redis:** login nonces, sign-outs, the rate limits and the CAPTCHA counts.
- **Frontend:** a dashboard for each role and the public trace page in English and Arabic.

## Technologies

| Part               | Tools                                                              |
| ------------------ | ------------------------------------------------------------------ |
| Smart contracts    | Solidity, OpenZeppelin AccessControl, Foundry (Forge, Cast, Anvil) |
| Backend            | Node.js, Express, ethers, Zod, Drizzle ORM                         |
| Data               | PostgreSQL, Redis                                                  |
| Frontend           | React, Vite, React Router, ethers, Recharts, qrcode.react          |
| Wallet             | MetaMask, with Sign-In with Ethereum messages                      |
| Running and checks | Docker Compose, GitHub Actions                                     |

## Progress

### Finished

- [x] Smart contracts for roles and the full Farm → Retailer custody workflow
- [x] Reservations that expire after 48 hours and can be released
- [x] Wallet login, sign-out, and sign-out of every session
- [x] Backend API for the whole batch workflow
- [x] Applying for a role, and admin approval or rejection (backend)
- [x] Record hashing and integrity verification
- [x] Licence certificate (PDF) with each role application (backend)
- [x] Batch search and filters (backend)
- [x] Saved drafts, so details are not lost if the save call never arrives
- [x] Batch history, transporter job board, profiles, availability and statistics
- [x] Rebuilding batches and transporter jobs from the chain
- [x] Chain, database, Redis and reconciler health checks, and a metrics endpoint with request metrics
- [x] Dashboards for each role, the public trace page in English and Arabic, and printable QR labels
- [x] Rate limits, and a CAPTCHA on public batch lookups that signed-in participants skip
- [x] Local demo with Docker, unit tests and an end-to-end test

## Limitations

- The system has run on a local blockchain only, not on a public network.
- It detects changes to recorded data, but cannot prove that the data was true when it was entered.
- The admin controls the roles and can replace the registry contract, so the admin must be trusted.
- Participants need a wallet and an internet connection.
- A hash cannot restore lost details, so the database still needs backups.

## Repository layout

- `API.md`: API reference, including the integration workflow.
- `contracts/`: smart contracts, deployment script and Solidity tests.
- `backend/`: API, database schema and migrations, ABIs and tests.
- `frontend/`: React application (see `frontend/README.md`).
- `scripts/`: local deployment and sample data scripts.
- `screenshots/`: the images in this file.
- `docker-compose.yml`: the full local stack.

## Requirements

- Docker and Docker Compose
- A browser wallet such as MetaMask, to sign in
- Node.js 24 or newer and npm (only to run the backend, the frontend or their checks outside Docker)
- Foundry (only to build or test the contracts outside Docker), with the submodules: `git submodule update --init --recursive`

## Local development setup

Run every command from the repo root unless a step says otherwise.

### 1. Start the services

On a fresh clone, create the settings file first. The backend needs the
`JWT_SECRET` in it (see step 2):

```sh
cp .env.example .env
```

```sh
docker compose up --build
```

This starts PostgreSQL and Anvil, deploys the contracts, registers the demo
participants on chain, creates their database tables (migrations) and stores
their names, and then starts the backend and the frontend. Open the app at
http://localhost:5173. Docker installs the packages itself, so you do not need
`npm install` for this. Run it with `--build` after pulling changes to `backend/`
or `frontend/`. Foundry (`forge`, `cast`, and `anvil`) runs inside
Docker; it does not need to be installed on the host.

Startup order is `anvil` → `deploy` → `seed` (chain roles) →
`migrate` (tables and demo participant rows) → `backend` → `demo-seed` (demo
batches and applications) and `frontend`. PostgreSQL starts before `migrate`,
and Redis before `backend`. To re-run just the database step, for example after
wiping the `postgres-data` volume:

```sh
docker compose run --rm migrate
```

#### The chain is kept between restarts

Anvil saves its chain in the `anvil-data` volume (every few seconds and on
shutdown), so stopping and starting the stack keeps every contract, role,
batch and transaction, in step with the database. On a restart, `deploy`,
`seed` and `demo-seed` see the existing contracts, roles and batches and skip
them.

If you change a contract, `deploy` stops with `The contracts changed since they
were deployed`. Reset the chain and the database together, then start again:

```sh
docker compose down -v
docker compose up --build
```

#### Demo participants

The seed registers one wallet per role, using Anvil's built-in dev accounts
(account 0 is the registry admin). They all have a name and profile in the
database, so every role can log in and appear in destination lists with no
manual setup.

| Role        | Anvil account | Address                                      | Name                    |
| ----------- | ------------- | -------------------------------------------- | ----------------------- |
| Admin       | 0             | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | (registry admin)        |
| FARMER      | 1             | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | Nablus Hills Farm       |
| MILL        | 2             | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | Al-Salam Olive Mill     |
| TRANSPORTER | 3             | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` | Al-Amal Transport       |
| STORAGE     | 4             | `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65` | Hebron Oil Storage      |
| EXPORTER    | 5             | `0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc` | Palestine Olive Exports |
| IMPORTER    | 6             | `0x976EA74026E726554dB657fA54763abd0C3a0aa9` | Levant Gourmet Imports  |
| RETAILER    | 7             | `0x14dC79964da2C08b23698B3D3cc7Ca32193d9955` | Green Table Market      |

The private keys are Anvil's public dev keys (mnemonic
`test test test test test test test test test test test junk`). Never use them
on a real network.

#### Demo batches

`demo-seed` creates 27 batches through the API, so each one has its records in
the database and its hashes on chain. Their IDs have the same form as the ones
the app makes (see Batch IDs in `API.md`): the first three letters of the farm's
place, the harvest year and four fixed characters, for example `NAB-2026-H4TX`
for a farm in Nablus. Each batch is stopped at a different point of the journey,
so every role's inbox has something in each section: listed, reserved, picked
up, waiting for confirmation, held, and delivered to the retailer.

| Batch           | What it shows                                                                         |
| --------------- | ------------------------------------------------------------------------------------- |
| `NAB-2026-7K3Q` | The example on the landing page: farm to Green Table Market, all verified, no quantity differences |
| `NAB-2026-H4TX` | Listed by the farm, waiting for a transporter                                         |
| `RAM-2026-D3NQ` | The fullest history: released reservations and delivery delays                      |
| `SAL-2026-J6HX` | `mismatch`: the mill record is changed in PostgreSQL after mining                     |
| `RAM-2026-U2VM` | The oil pickup to the exporter is mined but its record is never saved                 |
| `OLV-2026-A9TR`, `OLV-2026-W5NG`, `OLV-2026-C3ZL` | Made by the Arabic farm (below)                     |

The three `OLV-` batches are created by an Arabic farm (account 10, approved
through its application) and every text field in their records is in Arabic;
batch IDs, numbers and dates stay in Latin characters. Their place is written in
Arabic, so they get `OLV`, the prefix the app uses when the place has no Latin
letters. Account 10 gets ETH from the admin for gas.

A transporter whose reservation ended without a pickup cannot reserve that batch
again, so the released reservations are made by two more transporters, also
approved through their applications and funded by the admin: account 13 (Jordan
Valley Haulage) and account 14 (Northern Hills Freight). Al-Amal Transport
(account 3) makes every pickup.

The seed also files registration applications, each with a PDF licence
certificate: account 8 (pending, MILL), account 9 (rejected, STORAGE), and two
in Arabic, account 11 (pending, STORAGE) and account 12 (rejected, TRANSPORTER).

To start only the local blockchain:

```sh
docker compose up -d anvil
```

Exposed ports:

| Service        | Address                 |
| -------------- | ----------------------- |
| Frontend       | `http://localhost:5173` |
| PostgreSQL     | `localhost:5432`        |
| Backend        | `localhost:3000`        |
| Anvil JSON-RPC | `http://127.0.0.1:8545` |

Redis runs inside the Docker network only (`redis://redis:6379`, no published port). The backend keeps login nonces, sign-outs, the rate limits and the CAPTCHA counts there, so they survive a backend restart and are shared by every backend instance.

Check that Anvil is up:

```sh
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'
```

Expected result: `0x7a69` (chain id 31337).

### 2. Configure the backend

Docker Compose writes the deployed contract addresses into its shared runtime
volume before starting the backend. No manual address copying is required.
Keep the other Docker settings in the root `.env` file (copied from
`.env.example`). To run the backend outside Docker, put the settings in
`backend/.env` instead, starting from the same template, and set the contract
addresses there.

| Setting                                     | Meaning                                                                                                           |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`, `RPC_URL`, `CHAIN_ID`       | Required. The database and the chain.                                                                             |
| `REGISTRY_ADDRESS`, `BATCH_CUSTODY_ADDRESS` | Required. Written automatically in Docker.                                                                        |
| `JWT_SECRET`                                | Required, at least 32 characters.                                                                                 |
| `DEPLOY_BLOCK`                              | First block to read events from. Default `0`.                                                                     |
| `LOG_BLOCK_RANGE`                           | Blocks per event query. Default `10000`; lower it for public RPCs that limit the range.                           |
| `PORT`                                      | API port. Default `3000`.                                                                                         |
| `AUTH_DOMAIN`, `AUTH_URI`                   | Frontend address shown in the sign-in message.                                                                    |
| `CORS_ORIGIN`                               | Comma-separated origins allowed to call the API. Empty adds no CORS headers.                                      |
| `TRUST_PROXY`                               | Number of trusted proxies in front of the backend. Default `0`; Docker Compose sets `1`.                          |
| `REDIS_URL`                                 | Optional. Without it, nonces, sign-outs and the rate limits stay in the backend's memory, and the CAPTCHA is off. |
| `API_RATE_LIMIT`                            | Requests a minute per IP on every route but `/health` and `/metrics`. Default `300`; `0` turns it off.            |
| `HCAPTCHA_SECRET`                           | hCaptcha secret key for the public batch lookups. Empty turns the CAPTCHA off.                                    |
| `CAPTCHA_FREE_LOOKUPS`                      | Different batches an IP may look up a minute before the CAPTCHA. Default `3`.                                     |
| `RECONCILE_INTERVAL_MS`                     | How often the reconciler runs. Default `30000`; `0` turns it off.                                                 |
| `PENDING_SAVE_MAX_AGE_HOURS`                | Age after which a saved draft counts as expired. Default `24`.                                                    |

Write `KEY=value` with no spaces around `=`, no quotes and no trailing
backslashes. Never commit either `.env` file.

On a fresh Anvil chain the deploy addresses are normally identical every time, so you usually change nothing.

### 3. Generate the ABIs

Run this only in these cases:

- The first time you set up the project, if `backend/src/chain/abis/` is empty or missing.
- After you change a contract's functions or events.

You do **not** need it after an Anvil reset or a restart, because the ABIs describe the contract code, not the chain.

```sh
cd contracts && forge build && cd ../backend
npm run sync:abis
```

Run `npm install` in `backend/` only the first time, and again when `package.json` changes (for example after pulling new dependencies).

### 4. Seed sample data

Docker Compose runs this for you. To run it by hand against a chain outside Docker:

```sh
export RPC_URL=http://127.0.0.1:8545
export REGISTRY_ADDRESS=0x...
export BATCH_CUSTODY_ADDRESS=0x...
bash scripts/seed.sh
```

This registers the seven demo participants on chain (see the table above), skipping any role already registered, so running it twice is safe. Store the participants' names in the database with `npm run db:seed` from `backend/` (after `npm run db:migrate`).

Then, with the backend running, create the demo batches and applications from `backend/`:

```sh
npm run seed:demo
```

It talks to the API (`API_URL`, default `http://localhost:3000`) and Anvil (`RPC_URL`, default `http://127.0.0.1:8545`), and skips batches and applications that already exist.

### 5. Verify the chain connection

With the stack running:

```sh
curl -s http://localhost:3000/batches/NAB-2026-H4TX/chain
curl -s http://localhost:3000/participants/0x70997970C51812dc3A010C7d01b50e0d17dc79C8/roles
```

The first should show `NAB-2026-H4TX` as `Listed` at stage `Farm`, waiting for a transporter; the second should list the `FARMER` role.

The demo uses publicly known Anvil development keys and is strictly for a local chain. Never fund or use those keys on a public or production network.

## Daily workflow

| Situation                                                                  | What to run                                                                          |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Stack stopped or restarted                                                 | `docker compose up --build`. The chain and the database are both kept.               |
| You changed a contract                                                     | `forge build`, then `npm run sync:abis` in `backend/`, then the reset routine below. |
| You want a clean demo                                                      | The reset routine below.                                                             |
| The database lost its batch or job rows, or they no longer match the chain | `npm run db:rebuild` in `backend/` (see below).                                      |

### Reset routine

Wipe the chain and the database together, then start fresh:

```sh
docker compose down -v
docker compose up --build
```

Resetting only one of them leaves the database pointing at transactions that
no longer exist on the chain (or the other way round), so always reset both.

Without Docker, start Anvil yourself, run `bash scripts/deploy.sh` from the
repo root, copy the printed addresses into `backend/.env`, seed the chain as in
[step 4](#4-seed-sample-data), and clear the old database rows.

### Rebuilding batches and jobs from the chain

The chain is the source of truth for which batches exist and where each
transporter job stands; the database only indexes them. If those rows are lost
or drift (a restored backup, a job stuck in the wrong state), rebuild them from
the contract events:

```sh
npm run db:rebuild -- --dry-run   # in backend/: show what would change
npm run db:rebuild                # write it
```

It reads the custody contract's events from the chain, reads every batch id from its
`createBatch` transaction, replays the listing, reservation, claim, handover and
receipt events into transporter jobs, then adds the missing `batches` rows and
replaces every `transporter_jobs` row in one transaction (job ids change). A
wallet named by the events but missing from the participant directory gets a
row without a profile; the script lists them. Record details were never on
chain, so they are not restored: a job whose listing, claim, handover or
receipt record is missing keeps `null` in that column, and the job board shows
no `outgoingDetails` for it.

### Checking that everything still works

From `backend/`:

```sh
npm test                  # unit tests, no services needed
npm run test:integration  # the real app on a real _test database, chain stubbed
npm run lint
npm run format:check
npm run test:e2e          # end-to-end, needs the Docker stack running
npm run docs:openapi      # rebuild openapi.json after a route or schema change
```

The API docs are at `http://localhost:3000/docs` (Swagger UI) and
`http://localhost:3000/openapi.json` while the backend runs.

Every new route needs an entry in `backend/src/api/openapi/routes.js`, then
`npm run docs:openapi`. Otherwise `tests/unit/openapi.test.js` fails: it checks
that every Express route is documented and that `openapi.json` is up to date.

The Vitest tests live in `backend/tests/`: `unit/`, `integration/` and `e2e/`,
one Vitest project each (see `backend/vitest.config.js`). The database-side unit
tests are still in `backend/test/` and run with `node --test`; `npm test` runs
both.

The integration tests need PostgreSQL, for example `docker compose up -d postgres`.
They use the database in `DATABASE_URL` (from the root `.env`) with `_test`
added to its name, or `TEST_DATABASE_URL` if set. Before the run they create
that database if it is missing, drop its schema and run every migration; before
each test they empty every table. They refuse any database whose name does not
end in `_test`.

From `contracts/`:

```sh
forge test
```

CI runs the contract tests and formatting, and the backend tests, lint and
formatting, on pull requests and on pushes to `main`. It does not run the
end-to-end test.

`npm run test:e2e` signs real transactions with Anvil's dev wallets and takes one
batch through all six stages, checking after each step what every role sees,
then confirms every event verifies against the chain. It also exercises login,
job reservations, file storage, transport delays, a tampered save, `/tx`,
and signing up for a role. It finishes in under a minute and creates its own
batch on every run so it can be repeated.
Run it after `docker compose up --build` has settled. It reads `API_URL`
(default `http://localhost:3000`) and `RPC_URL` (default
`http://127.0.0.1:8545`) if you need to point it elsewhere. Run it only against
the demo stack, never a real network.

### Changing the database schema

Edit `backend/src/db/schema.js`, then from `backend/`:

```sh
npm run db:generate -- --name describe_the_change   # writes a new folder in migrations/
npm run db:migrate                                   # applies it
```

Read the generated `migration.sql` before committing it. Commit the whole new
folder, including its `snapshot.json`: `generate` compares `schema.js` against the
newest snapshot, so a migration committed without one makes the next
`generate` produce wrong SQL. If you write a migration by hand (for example a
`CHECK` constraint), run `npm run db:generate` afterwards; it should report
"No schema changes". If it does not, the hand-written migration and `schema.js`
have drifted apart.

### Looking at transactions

```sh
docker compose logs anvil | grep "Transaction:"
cast tx <txHash> --rpc-url http://127.0.0.1:8545
cast receipt <txHash> --rpc-url http://127.0.0.1:8545
```

## Run the applications directly

Backend:

```sh
cd backend
npm install
npm run dev
```

The settings are read from `backend/.env` (see [step 2](#2-configure-the-backend)). At startup the backend checks that the chain id matches `CHAIN_ID` and that both contracts are deployed, and exits with a message if not. The database tables come from the migrations, which are not run by `npm run dev`:

```sh
npm run db:migrate   # create or update the tables
npm run db:seed      # store the demo participants (needs the chain seeded first)
```

Frontend, in another terminal. The Docker frontend uses the same port and does
not reload when code changes, so stop it first:

```sh
docker compose stop frontend
cd frontend
npm install
npm run dev
```

Vite prints the local URL, typically `http://localhost:5173`.

## Troubleshooting

| Symptom                                  | Likely cause and fix                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Connection refused` on port 8545        | Anvil is not running. Run `docker compose up -d anvil`.                                                                               |
| `No such file or directory` for a script | Wrong folder. Run `pwd`. Scripts in `scripts/` run from the repo root, and `npm` and `node scripts/...` commands run from `backend/`. |
| `Cannot find package 'dotenv'`           | Dependencies not installed. Run `npm install` in `backend/`.                                                                          |
| `relation "participants" does not exist` | The migrations have not run. Run `docker compose run --rm migrate`, or `npm run db:migrate` in `backend/`.                            |
| `ENOENT ... abis/*.json`                 | ABIs not generated. Run `npm run sync:abis` in `backend/`.                                                                            |
| `Missing script: "sync:abis"`            | Add the script to `backend/package.json`.                                                                                             |
| `deploy` fails: `The contracts changed`  | A contract changed since the saved chain was deployed. Run `docker compose down -v`, then `docker compose up --build`.                |
| Backend exits: `Backend not started: …`  | The startup check failed: the chain is unreachable, `CHAIN_ID` is wrong, or no contract is at an address. The message says which.     |
| Backend exits: `cannot reach Redis`      | `REDIS_URL` is set but Redis is not reachable. Start Redis, or remove the setting to run without it.                                  |

## License

_TODO_
