import { describe, expect, it } from "vitest";
import { Wallet, ZeroAddress } from "ethers";
import {
  checkCanConfirmReceipt,
  checkCanCreateBatch,
  checkCanInitiateHandover,
  checkCanPostForPickup,
  isAvailable,
} from "../../src/chain/checks.js";

const ME = Wallet.createRandom().address;
const OTHER = Wallet.createRandom().address;

const batch = (overrides = {}) => ({
  status: "Created",
  stage: "Mill",
  custodian: ME,
  pendingTarget: ZeroAddress,
  ...overrides,
});

const allowed = { allowed: true, code: null, reason: null };
const denied = (reason) => expect.objectContaining({ allowed: false, reason });

describe("checkCanCreateBatch", () => {
  it("allows a farmer to create a new batch id", () => {
    expect(checkCanCreateBatch({ role: "FARMER", batchExists: false })).toEqual(
      allowed,
    );
  });

  it("refuses anyone else, then an id already used", () => {
    expect(checkCanCreateBatch({ role: "MILL", batchExists: false })).toEqual(
      denied("caller is not a farmer"),
    );
    expect(checkCanCreateBatch({ role: "FARMER", batchExists: true })).toEqual(
      denied("batch already exists"),
    );
  });
});

describe("checkCanPostForPickup", () => {
  it("allows the custodian to list a batch it holds", () => {
    expect(checkCanPostForPickup({ batch: batch(), actor: ME })).toEqual(
      allowed,
    );
  });

  it("allows a held batch whose destination was cleared on receipt", () => {
    expect(
      checkCanPostForPickup({
        batch: batch({ destination: ZeroAddress }),
        actor: ME,
      }),
    ).toEqual(allowed);
  });

  it("compares the custodian without regard to letter case", () => {
    expect(
      checkCanPostForPickup({ batch: batch(), actor: ME.toLowerCase() }),
    ).toEqual(allowed);
  });

  it.each([
    [undefined, ME, "batch not found"],
    [batch({ status: "None" }), ME, "batch not found"],
    [batch(), OTHER, "caller is not current custodian"],
    [batch({ status: "Listed" }), ME, "batch not in a listable state"],
    [batch({ destination: OTHER }), ME, "batch is in transit"],
    [batch({ stage: "Retailer" }), ME, "batch already at final stage"],
  ])("refuses %#: %s", (state, actor, reason) => {
    expect(checkCanPostForPickup({ batch: state, actor })).toEqual(
      denied(reason),
    );
  });
});

describe("checkCanInitiateHandover", () => {
  const held = batch({ stage: "Farm", custodian: ME });
  const input = (overrides = {}) => ({
    batch: held,
    actor: ME,
    role: "TRANSPORTER",
    targetRole: "MILL",
    ...overrides,
  });

  it("allows the transporter holding the batch to hand it to the next stage", () => {
    expect(checkCanInitiateHandover(input())).toEqual(allowed);
  });

  it.each([
    [{ batch: undefined }, "batch not found"],
    [{ batch: batch({ status: "None" }) }, "batch not found"],
    [{ actor: OTHER }, "caller is not current custodian"],
    [{ role: "MILL" }, "caller is not a transporter"],
    [
      { batch: batch({ stage: "Farm", status: "PendingHandover" }) },
      "batch not in a handover-ready state",
    ],
    [{ batch: batch({ stage: "Retailer" }) }, "no stage after retailer"],
    [{ targetRole: "STORAGE" }, "target is not the next stage"],
  ])("refuses %#", (overrides, reason) => {
    expect(checkCanInitiateHandover(input(overrides))).toEqual(denied(reason));
  });
});

describe("checkCanConfirmReceipt", () => {
  const pending = batch({ status: "PendingHandover", pendingTarget: ME });

  it("allows the pending target to confirm", () => {
    expect(checkCanConfirmReceipt({ batch: pending, actor: ME })).toEqual(
      allowed,
    );
  });

  it("refuses a batch that is not pending handover", () => {
    for (const state of [undefined, batch()]) {
      expect(checkCanConfirmReceipt({ batch: state, actor: ME })).toEqual(
        denied("batch not pending handover"),
      );
    }
  });

  it("refuses anyone but the pending target", () => {
    expect(checkCanConfirmReceipt({ batch: pending, actor: OTHER })).toEqual(
      denied("caller is not the pending target"),
    );
  });
});

describe("isAvailable", () => {
  it("treats only an explicit 'unavailable' as unavailable", () => {
    expect(isAvailable("unavailable")).toBe(false);
    for (const value of ["available", null, undefined]) {
      expect(isAvailable(value)).toBe(true);
    }
  });
});
