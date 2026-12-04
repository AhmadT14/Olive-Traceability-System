import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { getAddress } from "ethers";
import { profileFor } from "../support/profiles.js";
import { stubModule, stubReader } from "../support/stubModule.js";

const reader = stubReader();
stubModule("chain/contracts.js", [], {
  registry: { interface: { encodeFunctionData: () => "0xdata" } },
  batchCustody: {},
  provider: {},
});
stubModule("config.js", [], {
  config: { REGISTRY_ADDRESS: "0x00000000000000000000000000000000000000a0" },
});
const participants = stubModule("db/repositories/participant.repository.js", [
  "findProfile",
  "insertIgnore",
  "upsertProfile",
  "listDirectory",
]);
stubModule("db/repositories/unitOfWork.js", [], {
  runInTransaction: (work) => work("exec"),
});
const files = stubModule("db/repositories/attachment.repository.js", [
  "findBySha256",
]);
stubModule("services/transaction.js", [], {
  prepareTransaction: async () => ({ to: "registry" }),
});
stubModule("services/participant.service.js", [], {
  readRoles: async () => [],
});

const { confirmRoleChange, prepareRoleChange } =
  await import("../../src/services/admin.service.js");

const ADMIN = getAddress("0xaaaa000000000000000000000000000000000001");
const FARMER = getAddress("0xbbbb000000000000000000000000000000000002");
const OTHER = "0xcccc000000000000000000000000000000000003";
const TX = `0x${"1".repeat(64)}`;
const certificate = { name: "licence.pdf", sha256: "a".repeat(64) };
const pdf = { contentType: "application/pdf", uploadedBy: OTHER };

let upserts;
let granted;
beforeEach(() => {
  upserts = [];
  granted = false;
  files.findBySha256 = async () => [pdf];
  reader.hasAdminRole = async (address) => address === ADMIN;
  reader.hasRole = async (role) => role === "FARMER" && granted;
  reader.decodeRegistryTx = async () => ({
    success: true,
    events: [
      {
        name: "RoleGranted",
        args: { role: "0x01", account: FARMER, sender: ADMIN },
      },
    ],
  });
  participants.findProfile = async () => null;
  participants.insertIgnore = async () => {};
  participants.upsertProfile = async (values, updates) => {
    upserts.push({ values, updates });
  };
});

const register = (profile) =>
  confirmRoleChange(
    { address: ADMIN },
    {
      address: FARMER,
      role: "FARMER",
      action: "register",
      txHash: TX,
      profile,
    },
  );

test("registration stores the licence certificate on the profile", async () => {
  granted = true;
  await register({ ...profileFor("FARMER"), licenseCertificate: certificate });
  assert.deepEqual(upserts[0].values.licenseCertificate, certificate);
  assert.deepEqual(upserts[0].updates.licenseCertificate, certificate);
});

test("registration without a certificate keeps the stored one", async () => {
  granted = true;
  await register(profileFor("FARMER"));
  assert.equal("licenseCertificate" in upserts[0].updates, false);
});

test("confirm refuses a certificate that is not a stored PDF", async () => {
  granted = true;
  files.findBySha256 = async () => [];
  await assert.rejects(
    register({ ...profileFor("FARMER"), licenseCertificate: certificate }),
    { status: 409, message: "licence certificate file is not stored" },
  );
  files.findBySha256 = async () => [{ ...pdf, contentType: "image/png" }];
  await assert.rejects(
    register({ ...profileFor("FARMER"), licenseCertificate: certificate }),
    { status: 400, message: "licence certificate must be a PDF" },
  );
  assert.deepEqual(upserts, []);
});

test("prepare checks the certificate before building the transaction", async () => {
  const body = {
    address: FARMER,
    role: "FARMER",
    action: "register",
    licenseCertificate: certificate,
  };
  const prepared = await prepareRoleChange({ address: ADMIN }, body);
  assert.deepEqual(prepared.transaction, { to: "registry" });
  assert.equal("licenseCertificate" in prepared, false);

  files.findBySha256 = async () => [{ ...pdf, contentType: "image/png" }];
  await assert.rejects(prepareRoleChange({ address: ADMIN }, body), {
    status: 400,
    message: "licence certificate must be a PDF",
  });
});

test("prepare without a certificate does not look for a file", async () => {
  files.findBySha256 = async () => {
    throw new Error("unexpected lookup");
  };
  const prepared = await prepareRoleChange(
    { address: ADMIN },
    { address: FARMER, role: "FARMER", action: "register" },
  );
  assert.equal(prepared.action, "register");
});
