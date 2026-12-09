import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { ZeroAddress } from "ethers";
import { stubModule } from "../support/stubModule.js";

const HOUR = 3600;
const TRANSPORTER = "0xAAAA000000000000000000000000000000000001";
const FARMER = "0xbbbb000000000000000000000000000000000002";
const MILL = "0xcccc000000000000000000000000000000000003";
const serverNow = () => Math.floor(Date.now() / 1000);

let chainSeconds;
let blockReads;
let deadline;
let status;

stubModule("chain/contracts.js", [], {
  registry: {},
  provider: {
    send: async (method, params) => {
      blockReads.push([method, ...params]);
      return { timestamp: `0x${chainSeconds.toString(16)}` };
    },
  },
  batchCustody: {
    batches: async () => ({
      status: BigInt(status),
      stage: 0n,
      custodian: FARMER,
      pendingTarget: ZeroAddress,
    }),
    destinations: async () => MILL,
    reservedBy: async () => (status === 4 ? TRANSPORTER : ZeroAddress),
    reservedUntil: async () => BigInt(deadline),
  },
});
const { getBatch, getChainTimeMs } = await import("../../src/chain/reader.js");

beforeEach(() => {
  blockReads = [];
  status = 4;
  chainSeconds = serverNow();
  deadline = serverNow() + 24 * HOUR;
});

test("a reservation the chain already treats as expired reads as listed, even if the server clock says otherwise", async () => {
  chainSeconds = serverNow() + 48 * HOUR;
  const batch = await getBatch("NAB-2026-7K3Q");
  assert.equal(batch.status, "Listed");
  assert.equal(batch.reservedBy, ZeroAddress);
  assert.equal(batch.reservedUntil, null);
  assert.deepEqual(blockReads, [["eth_getBlockByNumber", "latest", false]]);
});

test("a reservation the chain still holds stays reserved, even if the server clock is past its deadline", async () => {
  chainSeconds = serverNow() - 29 * HOUR;
  deadline = serverNow() - HOUR;
  const batch = await getBatch("NAB-2026-7K3Q");
  assert.equal(batch.status, "Reserved");
  assert.equal(batch.reservedBy, TRANSPORTER);
  assert.equal(batch.reservedUntil, new Date(deadline * 1000).toISOString());
});

test("the deadline second itself counts as expired, like the contract's check", async () => {
  chainSeconds = deadline;
  assert.equal((await getBatch("NAB-2026-7K3Q")).status, "Listed");
});

test("a batch that is not reserved costs no block read", async () => {
  status = 2;
  const batch = await getBatch("NAB-2026-7K3Q");
  assert.equal(batch.status, "Listed");
  assert.equal(batch.reservedUntil, null);
  assert.deepEqual(blockReads, []);
});

test("getChainTimeMs returns the latest block's time in milliseconds", async () => {
  chainSeconds = 1_800_000_000;
  assert.equal(await getChainTimeMs(), 1_800_000_000_000);
  assert.deepEqual(blockReads, [["eth_getBlockByNumber", "latest", false]]);
});
