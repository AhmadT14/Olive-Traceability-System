# Olive Traceability

An early-stage olive batch traceability project. The Solidity contracts provide an on-chain participant registry and custody workflow for batches moving from farms through mills, storage, exporters, importers, and retailers. Batch events accept hashes for harvest, outgoing, and intake records so documents can be tied to an on-chain history without storing their contents in the contract.

> **Project status:** the backend API and contract workflows are implemented through the complete Farm → Mill → Storage → Exporter → Importer → Retailer chain. The frontend has wallet login, a dashboard for each role, and the public batch trace page (see `frontend/README.md`).

## Repository layout

- `API.md`: API reference for the project team, including backend routes and integration workflow.
- `contracts/`: Foundry contracts, deployment script, and Solidity tests.
- `backend/`: Node.js API, PostgreSQL/Drizzle schema, and contract ABI support.
- `backend/src/validation/`: centralized Zod schemas for request payloads and role-specific profile details.
- `frontend/`: React and Vite application (role dashboards and the public trace page).
- `scripts/`: local Anvil deployment and sample data scripts.
- `docker-compose.yml`: PostgreSQL, backend, and local Anvil services.

## Requirements

- Docker and Docker Compose
- Node.js 24 or newer and npm (only needed for running the backend or frontend outside Docker)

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

Startup order is `anvil` → `deploy` → `seed` (chain roles and batch `B1`) →
`migrate` (tables and demo participant rows) → `backend`. To re-run just the
database step, for example after wiping the `postgres-data` volume:

```sh
docker compose run --rm migrate
```

#### The chain is kept between restarts

Anvil saves its chain in the `anvil-data` volume (every few seconds and on
shutdown), so stopping and starting the stack keeps every contract, role,
batch and transaction, in step with the database. On a restart, `deploy` and
`seed` see the existing contracts and batch `B1` and skip themselves.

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
on a real network. Batch `B1` is created by the farmer for the mill and has no
stored record details, so `/batches/B1/verify` reports it as `incomplete`.

To start only the local blockchain:

```sh
docker compose up -d anvil
```

Exposed ports:

| Service        | Address                 |
| -------------- | ----------------------- |
| PostgreSQL     | `localhost:5432`        |
| Backend        | `localhost:3000`        |
| Anvil JSON-RPC | `http://127.0.0.1:8545` |

Redis runs inside the Docker network only (`redis://redis:6379`, no published port). The backend keeps login nonces, sign-outs and the sign-in rate limit there, so they survive a backend restart and are shared by every backend instance.

Check that Anvil is up:

```sh
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'
```

Expected result: `0x7a69` (chain id 31337).

### 2. Configure the backend

Docker Compose writes the deployed contract addresses into its shared runtime
volume before starting the backend. No manual address copying is required.
Keep the other application settings in the root `.env` file (`.env.example` is
a template; copy it to `.env`). `JWT_SECRET` is required and must be at least 32
characters, otherwise the backend refuses to start:

```dotenv
RPC_URL=http://127.0.0.1:8545
CHAIN_ID=31337
# These addresses are generated automatically by Docker Compose during startup.
REGISTRY_ADDRESS=0x...
BATCH_CUSTODY_ADDRESS=0x...
DEPLOY_BLOCK=0
DATABASE_URL=postgres://olive_app:olive_pass@localhost:5432/olive_traceability
PORT=3000
JWT_SECRET=change-me-to-at-least-32-random-characters
# Optional. Without it the backend keeps nonces, sign-outs and the rate limit in its own memory.
REDIS_URL=redis://127.0.0.1:6379
```

Rules for this file:

- Write `KEY=value` with no spaces around `=`. The shell scripts read this file with `source`, and a space breaks them.
- No trailing backslashes and no quotes.
- Never commit `backend/.env`.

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
bash scripts/seed.sh
```

This registers the seven demo participants (see the table above) and creates batch `B1`. If `B1` already exists it does nothing, so running it twice is safe. It only touches the chain; store the participants' names in the database with `npm run db:seed` from `backend/` (after `npm run db:migrate`).

### 5. Verify the chain connection

With the stack running:

```sh
curl -s http://localhost:3000/batches/B1/chain
curl -s http://localhost:3000/participants/0x70997970C51812dc3A010C7d01b50e0d17dc79C8/roles
```

The first should show `B1` as `Listed` at stage `Farm`, waiting for a transporter; the second should list the `FARMER` role.

The demo uses publicly known Anvil development keys and is strictly for a local chain. Never fund or use those keys on a public or production network.

## Daily workflow

| Situation                    | What to run                                                                                     |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| Stack stopped or restarted   | `docker compose up --build`. The chain and the database are both kept.                          |
| You changed a contract       | `forge build`, then `npm run sync:abis` in `backend/`, then the reset routine below.           |
| You want a clean demo        | The reset routine below.                                                                        |
| The database lost its batch or job rows, or they no longer match the chain | `npm run db:rebuild` in `backend/` (see below). |

### Reset routine

Wipe the chain and the database together, then start fresh:

```sh
docker compose down -v
docker compose up --build
```

Resetting only one of them leaves the database pointing at transactions that
no longer exist on the chain (or the other way round), so always reset both.

Without Docker, start Anvil yourself, then run `bash scripts/deploy.sh` and
`bash scripts/seed.sh` from the repo root, copy the printed addresses into
`backend/.env`, and clear the old database rows.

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

Two checks, both run from `backend/`:

```sh
npm test          # fast unit tests, no services needed
npm run test:e2e  # end-to-end, needs the Docker stack running
```

`npm run test:e2e` signs real transactions with Anvil's dev wallets and takes one
batch through all seven stages, checking after each step what every role sees,
then confirms every event verifies against the chain. It also exercises login,
the public profile, profile editing, availability, the transporter job board,
and the admin directory. It finishes in under a minute, creates its own batch on
every run so it can be repeated, and puts back any profile field it changes.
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

The backend config validates `RPC_URL`, `CHAIN_ID`, both contract addresses, `JWT_SECRET`, and optionally `DEPLOY_BLOCK`, `PORT`, `AUTH_DOMAIN` and `AUTH_URI` (the frontend address shown in the sign-in message), and `LOG_BLOCK_RANGE` (blocks per event query, default 10,000; lower it for public RPCs that limit the range). At startup the backend checks that the chain id matches `CHAIN_ID` and that both contracts are deployed, and exits with a message if not. The database tables come from the migrations, which are not run by `npm run dev`:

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

| Symptom                                    | Likely cause and fix                                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Connection refused` on port 8545          | Anvil is not running. Run `docker compose up -d anvil`.                                                                               |
| `No such file or directory` for a script   | Wrong folder. Run `pwd`. Scripts in `scripts/` run from the repo root, and `npm` and `node scripts/...` commands run from `backend/`. |
| `command not found` when running `seed.sh` | A space or backslash in `backend/.env`. Check with `cat -A backend/.env`.                                                             |
| `Cannot find package 'dotenv'`             | Dependencies not installed. Run `npm install` in `backend/`.                                                                          |
| `relation "participants" does not exist`   | The migrations have not run. Run `docker compose run --rm migrate`, or `npm run db:migrate` in `backend/`.                            |
| `ENOENT ... abis/*.json`                   | ABIs not generated. Run `npm run sync:abis` in `backend/`.                                                                            |
| `Missing script: "sync:abis"`              | Add the script to `backend/package.json`.                                                                                             |
| `deploy` fails: `The contracts changed`    | A contract changed since the saved chain was deployed. Run `docker compose down -v`, then `docker compose up --build`.               |
| Backend exits: `Backend not started: …`    | The startup check failed: the chain is unreachable, `CHAIN_ID` is wrong, or no contract is at an address. The message says which.  |

## Contracts

From `contracts/`:

```sh
forge test
```

`ParticipantRegistry` lets the admin grant and revoke participant roles. `BatchCustody` records batch creation, pickup listing and claims, and named handovers with receipt confirmation. The receiver role must match the next supply-chain stage. Contract events include the supplied record hashes; the underlying records must be stored elsewhere.

## Current limitations

- The backend requires PostgreSQL, a deployed local chain, and wallet-signature authentication for end-to-end use.
- Variable event and role-specific profile details are stored in validated PostgreSQL JSONB fields; shared participant fields such as name, contact information, location, and availability remain relational.
- `docker-compose.yml` deploys and seeds contracts, runs the database migrations, and stores the demo participants automatically before starting the backend.
- The local chain is kept in a Docker volume; after a contract change it must be reset together with the database (`docker compose down -v`).
- No production network, deployment, or key-management configuration is included.
