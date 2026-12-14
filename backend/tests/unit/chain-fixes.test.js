import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Interface, id } from "ethers";
import { eventArgsToObject } from "../../src/chain/eventArgs.js";
import { AppError } from "../../src/errors.js";
import { buildRoleProfile } from "../../src/services/roleProfile.js";
import { PROFILE_DETAILS, profileFor } from "../support/profiles.js";
import { submitApplicationSchema } from "../../src/validation/signup.schemas.js";
import { confirmRoleChangeSchema } from "../../src/validation/admin.schemas.js";
import { updateProfileSchema } from "../../src/validation/participant.schemas.js";

const custody = new Interface(
  JSON.parse(
    readFileSync(
      new URL("../../src/chain/abis/BatchCustody.json", import.meta.url),
      "utf8",
    ),
  ),
);

const FARMER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const MILL = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";

test("eventArgsToObject gives the batch id topic hash, not [object Object]", () => {
  const harvestHash = id("harvest");
  const parsed = custody.parseLog(
    custody.encodeEventLog("BatchCreated", ["B1", FARMER, MILL, harvestHash]),
  );

  assert.deepEqual(eventArgsToObject(parsed), {
    batchId: id("B1"),
    farmer: FARMER,
    destinationAddress: MILL,
    harvestDataHash: harvestHash,
  });
});

test("eventArgsToObject works on the shape decodeCustodyTx returns", () => {
  const parsed = custody.parseLog(
    custody.encodeEventLog("BatchClaimed", ["B1", FARMER, id("pickup")]),
  );
  const event = {
    name: parsed.name,
    fragment: parsed.fragment,
    args: parsed.args,
  };

  assert.equal(eventArgsToObject(event).batchId, id("B1"));
  assert.equal(eventArgsToObject(event).transporter, FARMER);
});

test("buildRoleProfile leaves details out when the request has none", () => {
  const { values, updates } = buildRoleProfile(MILL, "MILL", {
    name: "Al-Salam Olive Mill",
  });

  assert.deepEqual(updates, { name: "Al-Salam Olive Mill" });
  assert.deepEqual(values, {
    walletAddress: MILL.toLowerCase(),
    name: "Al-Salam Olive Mill",
  });
});

test("buildRoleProfile writes only the fields that were sent", () => {
  const { updates } = buildRoleProfile(MILL, "MILL", {
    name: "Al-Salam Olive Mill",
    location: "Jenin",
    details: PROFILE_DETAILS.MILL,
  });

  assert.deepEqual(updates, {
    name: "Al-Salam Olive Mill",
    location: "Jenin",
    details: PROFILE_DETAILS.MILL,
  });
});

test("buildRoleProfile keeps the stored details of an earlier role", () => {
  const { updates } = buildRoleProfile(
    MILL,
    "MILL",
    {
      name: "Al-Salam Olive Mill",
      details: PROFILE_DETAILS.MILL,
    },
    { farmName: "Al-Salam Farm", certificationDetails: "organic" },
  );

  assert.deepEqual(updates.details, {
    farmName: "Al-Salam Farm",
    ...PROFILE_DETAILS.MILL,
  });
});

test("buildRoleProfile leaves stored details alone when none are sent", () => {
  const { updates } = buildRoleProfile(
    MILL,
    "MILL",
    { name: "Al-Salam Olive Mill" },
    { farmName: "Al-Salam Farm" },
  );

  assert.equal("details" in updates, false);
});

test("buildRoleProfile drops a stored other text the new category no longer needs", () => {
  const retailer = {
    businessName: "Green Table",
    retailLicenseDetails: "RL-12",
  };
  const stored = {
    ...retailer,
    businessType: "other",
    businessTypeOther: "Market stall",
    farmName: "Al-Salam Farm",
  };

  const grocery = buildRoleProfile(
    MILL,
    "RETAILER",
    { name: "Green Table", details: { ...retailer, businessType: "grocery" } },
    stored,
  );
  assert.deepEqual(grocery.updates.details, {
    ...retailer,
    businessType: "grocery",
    farmName: "Al-Salam Farm",
  });

  const renamed = buildRoleProfile(
    MILL,
    "RETAILER",
    {
      name: "Green Table",
      details: {
        ...retailer,
        businessType: "other",
        businessTypeOther: "Farmers market",
      },
    },
    stored,
  );
  assert.equal(renamed.updates.details.businessTypeOther, "Farmers market");
});

test("buildRoleProfile drops stored other markets when Other is no longer picked", () => {
  const exporter = {
    companyName: "Olive Export Co",
    exportLicenseDetails: "EX-1",
  };
  const { updates } = buildRoleProfile(
    MILL,
    "EXPORTER",
    {
      name: "Olive Export Co",
      details: { ...exporter, destinationMarkets: ["jordan"] },
    },
    {
      ...exporter,
      destinationMarkets: ["jordan", "other"],
      destinationMarketsOther: "Turkey",
    },
  );
  assert.deepEqual(updates.details, {
    ...exporter,
    destinationMarkets: ["jordan"],
  });
});

test("signup and registration take a map point, both coordinates or none", () => {
  const application = (profile) =>
    submitApplicationSchema.safeParse({
      role: "MILL",
      profile,
      licenseCertificate: { name: "licence.pdf", sha256: "a".repeat(64) },
    });
  const registration = (profile) =>
    confirmRoleChangeSchema.safeParse({
      address: MILL,
      role: "MILL",
      action: "register",
      txHash: `0x${"b".repeat(64)}`,
      profile,
    });
  const base = profileFor("MILL");
  const placed = { ...base, latitude: 32.4617, longitude: 35.2959 };

  for (const parse of [application, registration]) {
    assert.equal(parse(base).success, true);
    const withPoint = parse(placed);
    assert.equal(withPoint.success, true);
    assert.equal(withPoint.data.profile.latitude, 32.4617);
    assert.equal(withPoint.data.profile.longitude, 35.2959);
    assert.equal(parse({ ...base, latitude: 32.4617 }).success, false);
    assert.equal(parse({ ...base, longitude: 35.2959 }).success, false);
    assert.equal(
      parse({ ...base, latitude: 91, longitude: 35 }).success,
      false,
    );
  }
  assert.equal(
    application({ ...base, latitude: null, longitude: null }).success,
    false,
  );
  const cleared = registration({ ...base, latitude: null, longitude: null });
  assert.equal(cleared.success, true);
  assert.equal(cleared.data.profile.latitude, null);
  assert.equal(registration({ ...base, latitude: null }).success, false);
  assert.equal(
    registration({ ...base, latitude: null, longitude: 35.2959 }).success,
    false,
  );
});

test("profile editing still clears the map point with null", () => {
  assert.equal(
    updateProfileSchema.safeParse({ latitude: null, longitude: null }).success,
    true,
  );
});

test("buildRoleProfile saves a sent map point and keeps the stored one otherwise", () => {
  const placed = buildRoleProfile(MILL, "MILL", {
    name: "Al-Salam Olive Mill",
    latitude: 32.4617,
    longitude: 35.2959,
  });
  assert.equal(placed.updates.latitude, 32.4617);
  assert.equal(placed.updates.longitude, 35.2959);

  const unplaced = buildRoleProfile(MILL, "MILL", {
    name: "Al-Salam Olive Mill",
  });
  assert.equal("latitude" in unplaced.updates, false);
  assert.equal("longitude" in unplaced.updates, false);

  const removed = buildRoleProfile(MILL, "MILL", {
    name: "Al-Salam Olive Mill",
    latitude: null,
    longitude: null,
  });
  assert.equal(removed.updates.latitude, null);
  assert.equal(removed.updates.longitude, null);
});

test("buildRoleProfile rejects invalid details with 422", () => {
  assert.throws(
    () =>
      buildRoleProfile(MILL, "MILL", {
        name: "Al-Salam Olive Mill",
        details: { facilityName: 42 },
      }),
    (err) =>
      err instanceof AppError &&
      err.status === 422 &&
      err.message === "invalid profile details",
  );
});
