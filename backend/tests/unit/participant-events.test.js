import { test, beforeEach, describe } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Interface, getAddress, id } from "ethers";
import { stubModule } from "../support/stubModule.js";

const CUSTODY = "0x00000000000000000000000000000000000000b0";
const custodyInterface = new Interface(
  JSON.parse(
    readFileSync(
      new URL("../../src/chain/abis/BatchCustody.json", import.meta.url),
      "utf8",
    ),
  ),
);

let logs = [];
const provider = {
  getBlockNumber: async () => 100,
  getBlock: async (n) => ({ timestamp: 1_800_000_000 + n }),
  getLogs: async ({ topics }) =>
    logs.filter((log) =>
      topics.every(
        (topic, index) =>
          topic === null ||
          String(log.topics[index]).toLowerCase() === topic.toLowerCase(),
      ),
    ),
};
stubModule("config.js", [], {
  config: { DEPLOY_BLOCK: 0, LOG_BLOCK_RANGE: 1000 },
});
stubModule("chain/contracts.js", [], {
  registry: {},
  batchCustody: { target: CUSTODY, interface: custodyInterface },
  provider,
});

const { getEventsByActor } = await import("../../src/chain/reader.js");

const FARMER = getAddress("0xaaaa000000000000000000000000000000000001");
const MILL = getAddress("0xbbbb000000000000000000000000000000000002");
const DRIVER = getAddress("0xcccc000000000000000000000000000000000003");
const HASH = `0x${"1".repeat(64)}`;
const tx = (n) => `0x${String(n).padStart(64, "0")}`;

function log(name, args, blockNumber, index = 0) {
  const { data, topics } = custodyInterface.encodeEventLog(name, args);
  return {
    address: CUSTODY,
    data,
    topics,
    blockNumber,
    index,
    transactionHash: tx(blockNumber),
  };
}

describe("getEventsByActor", () => {
  beforeEach(() => {
    logs = [
      log("BatchCreated", ["B-1", FARMER, MILL, HASH], 10),
      log("BatchReserved", ["B-1", DRIVER, 99], 11),
      log("ReservationReleased", ["B-1", DRIVER, MILL], 12),
      log("BatchReserved", ["B-1", DRIVER, 99], 13),
      log("ReservationReleased", ["B-1", DRIVER, DRIVER], 14),
      log("BatchClaimed", ["B-1", DRIVER, HASH], 15),
      log("HandoverInitiated", ["B-1", DRIVER, MILL, HASH], 16),
      log("ReceiptConfirmed", ["B-1", MILL, HASH], 17),
    ];
  });

  test("lists only the steps the wallet took, newest first", async () => {
    const events = await getEventsByActor(DRIVER);
    assert.deepEqual(
      events.map((event) => [event.name, event.blockNumber]),
      [
        ["HandoverInitiated", 16],
        ["BatchClaimed", 15],
        ["ReservationReleased", 14],
        ["BatchReserved", 13],
        ["BatchReserved", 11],
      ],
    );
    assert.equal(events[0].batchTopic, id("B-1").toLowerCase());
    assert.equal(events[0].blockTime.getTime(), (1_800_000_000 + 16) * 1000);
  });

  test("a release by another wallet counts for the releaser", async () => {
    const events = await getEventsByActor(MILL);
    assert.deepEqual(
      events.map((event) => event.name),
      ["ReceiptConfirmed", "ReservationReleased"],
    );
  });

  test("a destination is not a step of that wallet", async () => {
    logs = [log("BatchCreated", ["B-1", FARMER, MILL, HASH], 10)];
    assert.deepEqual(await getEventsByActor(MILL), []);
  });
});
