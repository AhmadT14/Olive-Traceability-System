import { test } from "vitest";
import assert from "node:assert/strict";
import { ZeroAddress } from "ethers";
import {
  applyReservationDeadline,
  expectedReservationDeadline,
} from "../../src/chain/reservations.js";
import {
  checkCanClaimBatch,
  checkCanReserveBatch,
} from "../../src/chain/checks.js";

const TRANSPORTER = "0xAAAA000000000000000000000000000000000001";
const DEADLINE = 1_800_000_000;
const reserved = {
  status: "Reserved",
  stage: "Farm",
  custodian: "0xbbbb000000000000000000000000000000000002",
  pendingTarget: ZeroAddress,
  destination: "0xcccc000000000000000000000000000000000003",
  reservedBy: TRANSPORTER,
};

test("a live reservation keeps its state and reports its deadline", () => {
  const state = applyReservationDeadline(
    reserved,
    BigInt(DEADLINE),
    DEADLINE * 1000 - 1,
  );
  assert.deepEqual(state, {
    ...reserved,
    reservedUntil: new Date(DEADLINE * 1000).toISOString(),
  });
  assert.equal(
    checkCanClaimBatch({
      batch: state,
      actor: TRANSPORTER,
      role: "TRANSPORTER",
    }).allowed,
    true,
  );
});

test("from its deadline on, a reservation reads as listed, like the contract sees it", () => {
  const state = applyReservationDeadline(
    reserved,
    BigInt(DEADLINE),
    DEADLINE * 1000,
  );
  assert.deepEqual(state, {
    ...reserved,
    status: "Listed",
    reservedBy: ZeroAddress,
    reservedUntil: null,
  });
  assert.equal(
    checkCanReserveBatch({ batch: state, role: "TRANSPORTER" }).allowed,
    true,
  );
  assert.equal(
    checkCanClaimBatch({
      batch: state,
      actor: TRANSPORTER,
      role: "TRANSPORTER",
    }).reason,
    "batch not reserved for pickup",
  );
});

test("a batch that is not reserved has no deadline", () => {
  for (const status of ["Created", "Listed", "PendingHandover", "None"]) {
    assert.deepEqual(
      applyReservationDeadline(
        { ...reserved, status, reservedBy: ZeroAddress },
        0n,
      ),
      { ...reserved, status, reservedBy: ZeroAddress, reservedUntil: null },
    );
  }
});

test("the expected deadline is the current second plus the contract's TTL", () => {
  assert.equal(
    expectedReservationDeadline(172_800n, DEADLINE * 1000 + 999),
    new Date((DEADLINE + 172_800) * 1000).toISOString(),
  );
});
