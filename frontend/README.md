# Zaytuna Trace frontend

React app for the Palestinian olive oil traceability system: a public batch trace page and wallet-based dashboards for each supply chain role.

Stack: React 19, Vite, react-router-dom 7 and ethers 6 in plain JavaScript. MUI for the interface, React Query and Axios for data, React Hook Form and Zod for forms, i18next for the Arabic and English texts of the public pages.

## Run it

To only use the app, run `docker compose up --build` from the repo root and open http://localhost:5173. Docker builds and serves the frontend with the rest of the stack.

To work on the code:

1. Start the backend stack from the repo root (Postgres, Anvil, API on port 3000), then run `docker compose stop frontend` to free the port. Skip this in mock mode.
2. Copy `.env.example` to `.env` and fill in the values.
3. `npm install`, then `npm run dev`, and open http://localhost:5173.

The dev server proxies `/api` to `http://localhost:3000` and strips the prefix, because the backend has no CORS.

## Environment

| Variable | Meaning |
| --- | --- |
| `VITE_API_URL` | API base path, `/api` in development |
| `VITE_CHAIN_ID` | Chain the wallet must use, `31337` for local Anvil |
| `VITE_USE_MOCKS` | `true` returns fixtures from `src/mocks` instead of calling the API |

## Testing by hand

Every role has its pages. The checklist below covers the main ones.

### Mock mode or real backend

Set `VITE_USE_MOCKS` in `.env`, then stop and restart `npm run dev`. Vite reads `.env` only at startup.

- `true`: no backend or Docker needed. MetaMask is still used to sign in (it signs a message, no transaction), but transactions are faked and nothing is sent to the chain.
- `false`: calls the real API through the proxy. See [Real backend](#real-backend) for what works there today.

In mock mode the fake chain is shared by every tab and survives a reload and a browser restart, so a copied link works in a new tab. "Reset mock" in the account menu (your name at the bottom of the sidebar, mock mode only) goes back to the demo batches.

### Wallets

These are the default Anvil test accounts. Their keys are public and the same on every Anvil install, so **never send real funds to them or use them on a real network**.

To add one in MetaMask: account menu, then **Add account or hardware wallet**, then **Import account**, and paste the private key. Add the local network first if MetaMask does not have it: RPC URL `http://127.0.0.1:8545`, chain ID `31337`, currency `ETH` (signing in from the app also offers to add it).

The same roles and names are used in mock mode and on the real backend (`seed.sh` and `backend/scripts/seed-db.js`).

| Account | Role | Name |
| --- | --- | --- |
| 0 | Admin | (no profile) |
| 1 | Farmer | Nablus Hills Farm |
| 2 | Mill | Al-Salam Olive Mill |
| 3 | Transporter | Al-Amal Transport |
| 4 | Storage | Hebron Oil Storage |
| 5 | Exporter | Palestine Olive Exports |
| 6 | Importer | Levant Gourmet Imports |
| 7 | Retailer | Green Table Market |

Address and private key of each account:

```text
0  Admin
   Address:     0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
   Private key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

1  Farmer
   Address:     0x70997970C51812dc3A010C7d01b50e0d17dc79C8
   Private key: 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d

2  Mill
   Address:     0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
   Private key: 0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a

3  Transporter
   Address:     0x90F79bf6EB2c4f870365E785982E1f101E93b906
   Private key: 0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6

4  Storage
   Address:     0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65
   Private key: 0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a

5  Exporter
   Address:     0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc
   Private key: 0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba

6  Importer
   Address:     0x976EA74026E726554dB657fA54763abd0C3a0aa9
   Private key: 0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e

7  Retailer
   Address:     0x14dC79964da2C08b23698B3D3cc7Ca32193d9955
   Private key: 0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356
```

### Demo batches (mock mode)

| Batch | What it shows |
| --- | --- |
| `B1` | At the farm, waiting for pickup |
| `DEMO-1` | Full journey from farm to retailer, all records verified |
| `DEMO-2` | Pressed at the mill, waiting for pickup to storage |
| `DEMO-3` | At the mill, but the mill intake record was changed: integrity shows a mismatch |

### Checklist

**Public pages (no sign in)**

1. Open `/`: the landing page, with the batch code box at the top. Submitting an empty box shows an error. The language button switches to Arabic (right to left), and the moon button to dark mode. "Trace a batch" in the header opens `/trace`, the same search on its own page with the system status.
2. Trace `DEMO-1`: "Olive oil", "Now at Green Table Market", a green "Verified on the blockchain" card, "6 of 6 stages". A stage opens when you click it, with each record marked "Matches". "Show the blockchain proof" lists blocks and transactions, and "Transport details" opens each transport leg. From 900 px wide the stages are in a row and the picked one shows its records under it; on a phone they are under each other.
3. Trace `DEMO-2`: two stages filled, the other four say "Not yet" with a dashed line, and a yellow box shows a quantity difference.
4. Trace `DEMO-3`: a red "Records do not match" card, and the mill "On arrival" record is marked "Changed".
5. Open `/trace/XYZ`: "Batch not found" with a box to search again.
6. In DevTools device mode at 375 px wide, no page scrolls sideways.

**Sign in and roles**

1. Sign in with each account. Each lands on its own area with its own sidebar links: farmer on `/farmer`, mill on `/mill`, admin on `/admin`. Under 900 px the sidebar is behind a Menu button. Your name at the bottom of the sidebar opens the account menu: Settings, the wallet address, your other roles and Sign out. The moon button next to the logo (at the top right on a phone) switches to dark mode.
2. As the farmer, type `/mill/inbox` in the address bar. You are sent back to `/farmer`.
3. Reload, or close the tab and open the app in a new one. You stay signed in until the session ends (one hour after signing in). Sign out in one tab and the other tabs sign out too.
4. Switch account in MetaMask. You are signed out with a message.
5. In MetaMask, disconnect `localhost:5173`. You stay signed in and a yellow notice says MetaMask is not connected, with a "Connect wallet" button. (Locking MetaMask shows nothing; it asks for the password when you sign.)
6. Switch MetaMask to another network. A yellow notice offers "Switch network".

**Farmer pages (sign in as account 1)**

1. "Overview" (`/farmer`) shows the numbers, two charts and the farmer's batches with stage, status and who holds them. In mock mode that is `B1` and `DEMO-1` to `DEMO-3`.
2. "Create batch": the batch ID is filled in and cannot be edited, and Farm location starts as the farm profile location ("Nablus", so the ID starts with `NAB-`). Changing the location or harvest year changes the ID.
3. Submitting empty marks every required field.
4. Fill the required fields and submit. The four steps (Preparing, Waiting for wallet, Mining, Saving details) turn green, then the success screen shows the batch ID, a copyable public link, and links to the batch page and the public page. The new batch is now on "Overview".
5. Retry test (mock mode): Farm notes exactly `mock: fail save once`. Saving fails and "Retry saving details" appears. "Waiting to save" in the sidebar shows 1. Reload: the button is still there. Click it: it saves without asking to sign.
6. "Find a batch" searches every batch. Open `B1`: the check, the status and the timeline. A search without a result offers to open the exact ID.

### Real backend

From the repo root, run `docker compose down -v`, then `docker compose up --build`. The `migrate` service creates the tables and stores the participant profiles, and `seed.sh` registers all seven roles on chain. After that, everything above works on the real backend too, except the mock demo batches and the save retry test, which only exist in mock mode. The real demo batches are `DEMO-01` to `DEMO-26`.

## Scripts

- `npm run dev`: development server
- `npm run build`: production build into `dist`
- `npm run lint`: ESLint

## Layout

- `src/api`: every API call, with the mock switch
- `src/mocks`: fixtures shaped like the `API.md` responses
- `src/wallet`: MetaMask connection and network checks
- `src/auth`: login session, role guard, role list
- `src/components`: shared UI pieces
- `src/features`: pages, grouped by area
- `src/routes`: the route table
- `src/theme`: the MUI theme, light and dark, and the fonts
- `src/i18n`: i18next and the public texts in English and Arabic
- `src/forms`: form fields, their Zod schemas and the shared forms
- `src/hooks`, `src/lib`: React Query helpers and the query client
- `src/app`: the providers around the app

Texts behind sign in are in a `strings.js` per area and are only in English for now.
