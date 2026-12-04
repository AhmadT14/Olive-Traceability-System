import { test, beforeEach, describe } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Interface, ZeroHash, getAddress, id, zeroPadValue } from "ethers";
import { stubModule } from "../support/stubModule.js";
import { roleName } from "../../src/chain/enums.js";
import { roleChangesResponseSchema } from "../../src/validation/response.schemas.js";

const REGISTRY = "0x00000000000000000000000000000000000000a0";
const registryInterface = new Interface(
  JSON.parse(
    readFileSync(
      new URL("../../src/chain/abis/ParticipantRegistry.json", import.meta.url),
      "utf8",
    ),
  ),
);

const provider = {};
stubModule("config.js", [], {
  config: { DEPLOY_BLOCK: 0, LOG_BLOCK_RANGE: 100 },
});
stubModule("chain/contracts.js", [], {
  registry: { target: REGISTRY, interface: registryInterface },
  batchCustody: {},
  provider,
});

const { getRoleChanges } = await import("../../src/chain/reader.js");

const ADMIN = getAddress("0xaaaa000000000000000000000000000000000001");
const MILL = getAddress("0xbbbb000000000000000000000000000000000002");
const NEW_ADMIN = getAddress("0xcccc000000000000000000000000000000000003");
const tx = (n) => `0x${String(n).repeat(64)}`;

function log(name, role, account, sender, blockNumber, index = 0) {
  const { data, topics } = registryInterface.encodeEventLog(name, [
    role,
    account,
    sender,
  ]);
  return {
    address: REGISTRY,
    data,
    topics,
    blockNumber,
    index,
    transactionHash: tx(blockNumber).toUpperCase().replace("0X", "0x"),
  };
}

const roleAdminChanged = (blockNumber) => {
  const { data, topics } = registryInterface.encodeEventLog(
    "RoleAdminChanged",
    [id("MILL_ROLE"), ZeroHash, ZeroHash],
  );
  return {
    address: REGISTRY,
    data,
    topics,
    blockNumber,
    index: 0,
    transactionHash: tx(blockNumber),
  };
};

let requests;
let logs;
beforeEach(() => {
  requests = [];
  logs = [];
  provider.getBlockNumber = async () => 9;
  provider.getLogs = async (filter) => {
    requests.push(filter);
    return logs;
  };
  provider.getBlock = async (n) => ({ timestamp: 1_700_000_000 + n });
});

test("role hashes read as role names, the zero hash as ADMIN", () => {
  assert.equal(roleName(id("MILL_ROLE")), "MILL");
  assert.equal(
    roleName(id("RETAILER_ROLE").toUpperCase().replace("0X", "0x")),
    "RETAILER",
  );
  assert.equal(roleName(ZeroHash), "ADMIN");
  assert.equal(roleName(id("OTHER_ROLE")), id("OTHER_ROLE"));
});

describe("getRoleChanges", () => {
  test("reads grants and revocations from the registry, newest first, with block times", async () => {
    logs = [
      log("RoleGranted", ZeroHash, ADMIN, ADMIN, 1),
      log("RoleGranted", id("MILL_ROLE"), MILL, ADMIN, 4),
      log("RoleRevoked", id("MILL_ROLE"), MILL, ADMIN, 6),
      log("RoleGranted", ZeroHash, NEW_ADMIN, ADMIN, 8, 0),
      log("RoleRevoked", ZeroHash, ADMIN, ADMIN, 8, 1),
      roleAdminChanged(9),
    ];

    const changes = await getRoleChanges(null);
    assert.deepEqual(
      changes.map(({ action, role, address, by, blockNumber }) => [
        action,
        role,
        address,
        by,
        blockNumber,
      ]),
      [
        ["revoked", "ADMIN", ADMIN, ADMIN, 8],
        ["granted", "ADMIN", NEW_ADMIN, ADMIN, 8],
        ["revoked", "MILL", MILL, ADMIN, 6],
        ["granted", "MILL", MILL, ADMIN, 4],
        ["granted", "ADMIN", ADMIN, ADMIN, 1],
      ],
    );
    assert.equal(changes[2].txHash, tx(6));
    assert.equal(changes[2].at, new Date(1_700_000_006 * 1000).toISOString());
    assert.ok(
      roleChangesResponseSchema.safeParse({ total: changes.length, changes })
        .success,
    );

    const [filter] = requests;
    assert.equal(filter.address, REGISTRY);
    assert.deepEqual(filter.topics, [
      [
        registryInterface.getEvent("RoleGranted").topicHash,
        registryInterface.getEvent("RoleRevoked").topicHash,
      ],
    ]);
  });

  test("filters on the account topic for one wallet", async () => {
    await getRoleChanges(MILL);
    assert.deepEqual(
      requests[0].topics[2],
      zeroPadValue(MILL.toLowerCase(), 32),
    );
    assert.equal(requests[0].topics[1], null);
  });
});
