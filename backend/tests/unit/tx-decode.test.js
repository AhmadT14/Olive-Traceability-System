import { test } from "vitest";
import assert from "node:assert/strict";
import { stubReader } from "../support/stubModule.js";

const reader = stubReader();

const { decodeTransaction } = await import("../../src/services/tx.service.js");

const TX = `0x${"ab".repeat(32)}`;

test("a malformed hash is a 400 and the chain is not read", async () => {
  let reads = 0;
  reader.decodeCustodyTx = async () => {
    reads += 1;
  };
  await assert.rejects(decodeTransaction("0x1234"), { status: 400 });
  assert.equal(reads, 0);
});

test("a transaction that is not mined is a 404", async () => {
  reader.decodeCustodyTx = async () => null;
  await assert.rejects(decodeTransaction(TX), { status: 404 });
});

test("a failed chain read is a 500", async () => {
  reader.decodeCustodyTx = async () => {
    throw new Error("rpc down");
  };
  await assert.rejects(decodeTransaction(TX), { status: 500 });
});

test("the hash is lower-cased and event args become plain strings", async () => {
  const seen = [];
  reader.decodeCustodyTx = async (hash) => {
    seen.push(hash);
    return {
      success: true,
      blockNumber: 42,
      events: [
        {
          name: "BatchListed",
          fragment: { inputs: [{ name: "custodian" }, { name: "quantity" }] },
          args: ["0xAbC", 1500n],
        },
      ],
    };
  };
  const result = await decodeTransaction(TX.toUpperCase().replace("0X", "0x"));
  assert.deepEqual(seen, [TX]);
  assert.deepEqual(result, {
    hash: TX,
    success: true,
    blockNumber: 42,
    events: [
      { name: "BatchListed", args: { custodian: "0xAbC", quantity: "1500" } },
    ],
  });
});
