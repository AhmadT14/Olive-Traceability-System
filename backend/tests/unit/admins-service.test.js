import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { getAddress, Interface, ZeroHash } from "ethers";
import { readFileSync } from "node:fs";
import { stubModule, stubReader } from "../support/stubModule.js";
import {
  adminChangePreparedResponseSchema,
  adminsResponseSchema,
} from "../../src/validation/response.schemas.js";

const abi = JSON.parse(
  readFileSync(
    new URL("../../src/chain/abis/ParticipantRegistry.json", import.meta.url),
    "utf8",
  ),
);
const registryInterface = new Interface(abi);
const REGISTRY = "0x00000000000000000000000000000000000000a0";

const reader = stubReader();
stubModule("chain/contracts.js", [], {
  registry: { interface: registryInterface },
});
stubModule("config.js", [], { config: { REGISTRY_ADDRESS: REGISTRY } });
const transaction = stubModule("services/transaction.js", [
  "prepareTransaction",
]);

const { listAdmins, prepareAdminChange } =
  await import("../../src/services/admins.service.js");

const OWNER = getAddress("0xaaaa000000000000000000000000000000000001");
const ADMIN = getAddress("0xbbbb000000000000000000000000000000000002");
const OTHER_ADMIN = getAddress("0xcccc000000000000000000000000000000000003");
const OUTSIDER = getAddress("0xdddd000000000000000000000000000000000004");

const as = (address) => ({ address });

beforeEach(() => {
  const admins = [OWNER, ADMIN, OTHER_ADMIN];
  reader.hasAdminRole = async (address) => admins.includes(address);
  reader.getAdmins = async () => admins;
  reader.getRegistryOwner = async () => OWNER;
  transaction.prepareTransaction = async (user, to, data) => ({
    from: user.address,
    to,
    data,
    value: "0x0",
    chainId: 31337,
    gas: "0x1",
  });
});

const decoded = ({ transaction: { to, data } }) => {
  assert.equal(to, REGISTRY);
  const { name, args } = registryInterface.parseTransaction({ data });
  return [name, ...args];
};

test("any admin can list the admins, and the owner is marked", async () => {
  const answer = await listAdmins(as(ADMIN));
  assert.deepEqual(answer, {
    admins: [
      { address: OWNER, isOwner: true },
      { address: ADMIN, isOwner: false },
      { address: OTHER_ADMIN, isOwner: false },
    ],
  });
  assert.ok(adminsResponseSchema.safeParse(answer).success);
});

test("a caller who is not an admin can neither list nor change admins", async () => {
  const refused = { status: 403, code: "NOT_ADMIN" };
  await assert.rejects(listAdmins(as(OUTSIDER)), refused);
  for (const action of ["add", "remove"]) {
    await assert.rejects(
      prepareAdminChange(as(OUTSIDER), { address: OUTSIDER, action }),
      refused,
    );
  }
});

test("the owner adds and removes admins", async () => {
  const added = await prepareAdminChange(as(OWNER), {
    address: OUTSIDER.toLowerCase(),
    action: "add",
  });
  assert.equal(added.address, OUTSIDER);
  assert.equal(added.action, "add");
  assert.deepEqual(decoded(added), ["grantRole", ZeroHash, OUTSIDER]);
  assert.ok(adminChangePreparedResponseSchema.safeParse(added).success);

  const removed = await prepareAdminChange(as(OWNER), {
    address: ADMIN,
    action: "remove",
  });
  assert.deepEqual(decoded(removed), ["revokeRole", ZeroHash, ADMIN]);
});

test("an admin can step down but not change other admins", async () => {
  const steppedDown = await prepareAdminChange(as(ADMIN), {
    address: ADMIN.toLowerCase(),
    action: "remove",
  });
  assert.deepEqual(decoded(steppedDown), ["renounceRole", ZeroHash, ADMIN]);

  const refused = { status: 403, code: "NOT_OWNER" };
  for (const [address, action] of [
    [OUTSIDER, "add"],
    [ADMIN, "add"],
    [OTHER_ADMIN, "remove"],
    [OWNER, "remove"],
  ]) {
    await assert.rejects(
      prepareAdminChange(as(ADMIN), { address, action }),
      refused,
    );
  }
});

test("409 for a change that does not fit the admins on chain", async () => {
  for (const [address, action, code] of [
    [ADMIN, "add", "ALREADY_ADMIN"],
    [OUTSIDER, "remove", "DOES_NOT_HAVE_ROLE"],
    [OWNER, "remove", "OWNER_CANNOT_BE_REMOVED"],
  ]) {
    await assert.rejects(prepareAdminChange(as(OWNER), { address, action }), {
      status: 409,
      code,
    });
  }
});

test("a bad body is refused before reading the chain", async () => {
  reader.hasAdminRole = async () => assert.fail("must not read the chain");
  for (const body of [
    {},
    { address: "0x1", action: "add" },
    { address: ADMIN, action: "register" },
  ]) {
    await assert.rejects(prepareAdminChange(as(OWNER), body), { status: 422 });
  }
});

test("a chain failure becomes a 500", async () => {
  reader.getRegistryOwner = async () => {
    throw new Error("rpc down");
  };
  await assert.rejects(listAdmins(as(OWNER)), { status: 500 });
  await assert.rejects(
    prepareAdminChange(as(OWNER), { address: OUTSIDER, action: "add" }),
    { status: 500 },
  );
});
