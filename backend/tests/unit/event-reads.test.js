import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Interface, id, zeroPadValue } from "ethers";
import { stubModule } from "../support/stubModule.js";

const CUSTODY = "0x00000000000000000000000000000000000000c0";
const custody = new Interface(
  JSON.parse(
    readFileSync(
      new URL("../../src/chain/abis/BatchCustody.json", import.meta.url),
      "utf8",
    ),
  ),
);

const provider = {};
stubModule("config.js", [], {
  config: { DEPLOY_BLOCK: 3, LOG_BLOCK_RANGE: 10 },
});
stubModule("chain/contracts.js", [], {
  batchCustody: { target: CUSTODY, interface: custody },
  registry: {},
  provider,
});

const {
  getBatchCreatedEvents,
  getBatchHistory,
  getBatchTopicsForAddress,
  getCustodyEvents,
} = await import("../../src/chain/reader.js");

const FARMER = "0xAAAA000000000000000000000000000000000001";
const MILL = "0xBBBB000000000000000000000000000000000002";
const TRANSPORTER = "0xDDDD000000000000000000000000000000000004";
const HASH = `0x${"ab".repeat(32)}`;
const tx = (n) => `0x${String(n).repeat(64)}`;

function log(name, values, blockNumber, index = 0) {
  const { data, topics } = custody.encodeEventLog(name, values);
  return {
    address: CUSTODY,
    data,
    topics,
    blockNumber,
    index,
    transactionHash: tx(blockNumber).toUpperCase().replace("0X", "0x"),
  };
}

const created = (batchId, block) =>
  log("BatchCreated", [batchId, FARMER, MILL, HASH], block);
const reserved = (batchId, block) =>
  log("BatchReserved", [batchId, TRANSPORTER, 1_700_172_800], block);
const registryChanged = (block) =>
  log("RegistryChanged", [FARMER, MILL], block);

let requests;
let logs;
beforeEach(() => {
  requests = [];
  logs = () => [];
  provider.getBlockNumber = async () => 25;
  provider.getLogs = async (filter) => {
    requests.push(filter);
    return logs(filter);
  };
  provider.getBlock = async (n) => ({ timestamp: 1_700_000_000 + n });
});

test("event reads page from the deploy block to the latest block", async () => {
  await getBatchHistory("B1");
  assert.deepEqual(
    requests.map(({ fromBlock, toBlock }) => [fromBlock, toBlock]),
    [
      [3, 12],
      [13, 22],
      [23, 25],
    ],
  );
  assert.ok(requests.every((filter) => filter.address === CUSTODY));
});

test("a batch's history asks the chain for the batch's topic only", async () => {
  logs = ({ fromBlock }) =>
    fromBlock === 3 ? [created("B1", 4), reserved("B1", 7)] : [];

  const history = await getBatchHistory("B1");
  assert.deepEqual(requests[0].topics, [null, id("B1")]);
  assert.deepEqual(
    history.map(({ name, txHash, blockNumber }) => [name, txHash, blockNumber]),
    [
      ["BatchCreated", tx(4), 4],
      ["BatchReserved", tx(7), 7],
    ],
  );
  assert.equal(history[0].args.farmer.toLowerCase(), FARMER.toLowerCase());
  assert.equal(history[0].args.batchId, id("B1"));
});

test("a farmer's created batches come with their block times", async () => {
  logs = ({ fromBlock }) => (fromBlock === 3 ? [created("B1", 4)] : []);

  assert.deepEqual(await getBatchCreatedEvents(FARMER), [
    { txHash: tx(4), blockNumber: 4, timestamp: 1_700_000_004 },
  ]);
  assert.deepEqual(requests[0].topics, [
    custody.getEvent("BatchCreated").topicHash,
    null,
    zeroPadValue(FARMER.toLowerCase(), 32),
  ]);
});

test("a participant's batches are the ones whose events name them in any address topic", async () => {
  const topic = zeroPadValue(MILL.toLowerCase(), 32);
  logs = ({ fromBlock, topics }) => {
    if (fromBlock !== 3) return [];
    if (topics.length === 3) return [registryChanged(5)];
    return [created("B1", 4), created("B2", 6), created("B1", 8)];
  };

  const topics = await getBatchTopicsForAddress(MILL);
  assert.deepEqual(
    requests
      .filter((filter) => filter.fromBlock === 3)
      .map((filter) => filter.topics),
    [
      [null, null, topic],
      [null, null, null, topic],
    ],
  );
  assert.deepEqual([...topics].sort(), [id("B1"), id("B2")].sort());
});

test("every custody event is read for a rebuild, oldest first", async () => {
  logs = ({ fromBlock }) =>
    fromBlock === 3
      ? [created("B1", 4), registryChanged(5)]
      : fromBlock === 13
        ? [reserved("B1", 14)]
        : [];

  const events = await getCustodyEvents();
  assert.deepEqual(requests[0].topics, []);
  assert.deepEqual(
    events.map(({ eventName, txHash, batchTopic, blockTime }) => [
      eventName,
      txHash,
      batchTopic,
      blockTime.getTime(),
    ]),
    [
      ["BatchCreated", tx(4), id("B1"), 1_700_000_004_000],
      ["BatchReserved", tx(14), id("B1"), 1_700_000_014_000],
    ],
  );
});
