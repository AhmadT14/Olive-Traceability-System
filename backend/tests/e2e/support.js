import { test } from "vitest";
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { HDNodeWallet, JsonRpcProvider, parseEther, Wallet } from "ethers";

export const API_URL = process.env.API_URL ?? "http://localhost:3000";
const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8545";
const MNEMONIC = "test test test test test test test test test test test junk";

const ACCOUNT = {
  ADMIN: 0,
  FARMER: 1,
  MILL: 2,
  TRANSPORTER: 3,
  STORAGE: 4,
  EXPORTER: 5,
  IMPORTER: 6,
  RETAILER: 7,
};

// cacheTimeout -1: ethers otherwise reuses a nonce it fetched a moment ago.
const provider = new JsonRpcProvider(RPC_URL, undefined, { cacheTimeout: -1 });
const privateKey = (role) =>
  HDNodeWallet.fromPhrase(
    MNEMONIC,
    undefined,
    `m/44'/60'/0'/0/${ACCOUNT[role]}`,
  ).privateKey;
export const address = (role) => new Wallet(privateKey(role)).address;

const ID_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newBatchId = () =>
  `TST-${new Date().getFullYear()}-${Array.from(
    { length: 4 },
    () => ID_CHARACTERS[randomInt(ID_CHARACTERS.length)],
  ).join("")}`;

const failed = [];
export function check(label, condition, detail = "") {
  console.log(`${condition ? "ok  " : "FAIL"} ${label}`);
  if (!condition) {
    failed.push(label);
    if (detail) console.log(`       ${detail}`);
  }
}

export async function api(method, path, { token, body } = {}) {
  const response = await fetch(API_URL + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = text;
  try {
    json = JSON.parse(text);
  } catch {
    // leave the raw text
  }
  return { status: response.status, body: json };
}

export function section(name, run) {
  return test(name, async () => {
    console.log(`\n# ${name}`);
    const start = failed.length;
    await run();
    assert.deepEqual(failed.slice(start), [], "failed checks");
  });
}

export async function signIn(wallet, label) {
  const nonce = await api("POST", "/auth/nonce", {
    body: { address: wallet.address },
  });
  const signature = await wallet.signMessage(nonce.body.message);
  const login = await api("POST", "/auth/login", {
    body: { address: wallet.address, signature },
  });
  if (login.status !== 200) {
    throw new Error(`login as ${label} failed: ${JSON.stringify(login.body)}`);
  }
  return { ...login.body, wallet };
}

const sessions = {};
export async function as(role) {
  if (!sessions[role]) {
    sessions[role] = await signIn(new Wallet(privateKey(role), provider), role);
  }
  return sessions[role];
}

export async function addWallet(name) {
  const wallet = Wallet.createRandom(provider);
  const admin = (await as("ADMIN")).wallet;
  const nonce = await provider.getTransactionCount(admin.address, "latest");
  const funding = await admin.sendTransaction({
    to: wallet.address,
    value: parseEther("1"),
    nonce,
  });
  await funding.wait();
  sessions[name] = await signIn(wallet, name);
  return wallet;
}

export async function addTransporter(name) {
  const wallet = await addWallet(name);

  const change = {
    address: wallet.address,
    role: "TRANSPORTER",
    action: "register",
  };
  const { txHash } = await sendPrepared(
    `register ${name}`,
    "ADMIN",
    "/admin/participants/prepare-role-change",
    change,
  );
  const confirmed = await call(
    "ADMIN",
    "POST",
    "/admin/participants/confirm-role-change",
    {
      ...change,
      txHash,
      profile: {
        name: `E2E Transporter ${wallet.address.slice(2, 8)}`,
        contactPhone: "+970 59 000 0098",
        email: "e2e-transporter@example.test",
        address: "Main street 1",
        location: "Nablus",
        details: {
          companyName: "E2E Transporter",
          vehicleDetails: "Truck, 5 t",
          licenseDetails: "Licensed carrier",
        },
      },
    },
  );
  if (confirmed.status >= 300) {
    throw new Error(
      `register ${name}: ${confirmed.status} ${JSON.stringify(confirmed.body)}`,
    );
  }
  sessions[name] = await signIn(wallet, name);
  return wallet.address;
}

export const call = async (role, method, path, body) =>
  api(method, path, { token: (await as(role)).token, body });

export async function uploadFile(role, bytes, name) {
  const response = await fetch(`${API_URL}/attachments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/pdf",
      "X-File-Name": encodeURIComponent(name),
      Authorization: `Bearer ${(await as(role)).token}`,
    },
    body: bytes,
  });
  return {
    status: response.status,
    body: await response.json().catch(() => null),
  };
}

// Prepares a transaction, then signs and sends it from the role's wallet.
// Throws on any unexpected status so a broken step stops the run with the
// reason instead of cascading into confusing failures.
export async function sendPrepared(label, role, preparePath, body) {
  const session = await as(role);
  const prepared = await api("POST", preparePath, {
    token: session.token,
    body,
  });
  if (prepared.status !== 200) {
    throw new Error(
      `${label}: prepare ${prepared.status} ${JSON.stringify(prepared.body)}`,
    );
  }

  const nonce = await provider.getTransactionCount(
    session.wallet.address,
    "latest",
  );
  const tx = await session.wallet.sendTransaction({
    to: prepared.body.transaction.to,
    data: prepared.body.transaction.data,
    value: 0,
    nonce,
  });
  await tx.wait();
  return { txHash: tx.hash, prepared: prepared.body };
}

// Prepares, signs and sends a transaction, then saves the record.
export async function step(
  label,
  role,
  preparePath,
  body,
  savePath,
  extraSave = {},
) {
  const { txHash } = await sendPrepared(label, role, preparePath, body);

  // Everything except the routing fields is the record that was hashed.
  const {
    batchId: _batchId,
    destinationAddress: _destination,
    targetAddress: _target,
    ...record
  } = body;
  const saved = await call(role, "POST", savePath, {
    txHash,
    ...record,
    ...extraSave,
  });
  if (saved.status !== 201) {
    throw new Error(
      `${label}: save ${saved.status} ${JSON.stringify(saved.body)}`,
    );
  }
}

// Reserving and releasing have no record: the save call carries only the
// transaction hash. Each one adds an event to the batch's history, counted
// here per batch for the history check.
export const reservationEvents = {};
async function reservationCall(label, role, jobId, method) {
  const { txHash, prepared } = await sendPrepared(
    label,
    role,
    `/transporter-jobs/${jobId}/prepare-${label}`,
  );
  reservationEvents[prepared.batchId] =
    (reservationEvents[prepared.batchId] ?? 0) + 1;
  return call(role, method, `/transporter-jobs/${jobId}/reserve`, { txHash });
}
export const reserve = (role, jobId) =>
  reservationCall("reserve", role, jobId, "POST");
export const release = (role, jobId) =>
  reservationCall("release", role, jobId, "DELETE");
export async function releaseByBatch(role, batchId) {
  const { txHash } = await sendPrepared(
    "release by batch",
    role,
    `/batches/${batchId}/prepare-release`,
  );
  reservationEvents[batchId] = (reservationEvents[batchId] ?? 0) + 1;
  return call(role, "DELETE", `/batches/${batchId}/reservation`, { txHash });
}

export const ids = (response, key) =>
  (response.body[key] ?? []).map((b) => b.batchId);
export const openJobs = async () =>
  (await call("TRANSPORTER", "GET", "/transporter-jobs")).body.jobs ?? [];
export const ownJobs = async (role = "TRANSPORTER") =>
  (await call(role, "GET", "/transporter-jobs?mine=true")).body.jobs ?? [];
export const openJobId = async (batchId) =>
  (await openJobs()).find(
    (j) => j.batchId === batchId && j.status === "available",
  )?.id;
