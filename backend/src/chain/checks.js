import { ZeroAddress } from "ethers";
import { sameAddress } from "./addresses.js";
import { batchExists, Stage, StageRole } from "./enums.js";

// Builds an allowed check result.
const allow = () => ({ allowed: true, code: null, reason: null });
// Builds a denied check result with its reason.
const deny = (code, reason) => ({ allowed: false, code, reason });

// Compares two addresses, treating the zero address as no participant.
const sameParticipant = (left, right) =>
  sameAddress(left, right) && left.toLowerCase() !== ZeroAddress;

// Returns the stage after the given one, or null at the last stage.
export function getNextStage(stage) {
  const index = Stage.indexOf(stage);
  return index >= 0 && index < Stage.length - 1 ? Stage[index + 1] : null;
}

// Returns the role that owns the stage after the given one, or null.
export function getNextStageRole(stage) {
  return StageRole[getNextStage(stage)] ?? null;
}

// Tells whether a participant's availability lets them take work.
export const isAvailable = (availability) => availability !== "unavailable";

// Tells how a batch relates to a wallet: awaiting its confirmation, listed by it, held by it, or null.
export function classifyBatchForParticipant(batch, address) {
  if (!batch) return null;
  if (
    batch.status === "PendingHandover" &&
    sameParticipant(batch.pendingTarget, address)
  ) {
    return "awaitingMyConfirmation";
  }
  if (!sameParticipant(batch.custodian, address)) return null;
  if (batch.status === "Listed" || batch.status === "Reserved") {
    return "listedByMe";
  }
  if (batch.status === "Created" || batch.status === "PendingHandover") {
    return "holding";
  }
  return null;
}

// Checks that a farmer can create a batch with an unused ID.
export function checkCanCreateBatch({ role, batchExists }) {
  if (role !== "FARMER") return deny("NOT_FARMER", "caller is not a farmer");
  if (batchExists) return deny("BATCH_ALREADY_EXISTS", "batch already exists");
  return allow();
}

// Checks that the custodian can list a batch for pickup.
export function checkCanPostForPickup({ batch, actor }) {
  if (!batch || !batchExists(batch))
    return deny("BATCH_NOT_FOUND", "batch not found");
  if (!sameAddress(batch.custodian, actor)) {
    return deny("NOT_CUSTODIAN", "caller is not current custodian");
  }
  if (batch.status !== "Created")
    return deny("BATCH_NOT_LISTABLE", "batch not in a listable state");
  if (getNextStage(batch.stage) === null)
    return deny("BATCH_AT_FINAL_STAGE", "batch already at final stage");
  if (batch.destination && !sameAddress(batch.destination, ZeroAddress)) {
    return deny("BATCH_IN_TRANSIT", "batch is in transit");
  }
  return allow();
}

// Checks that a transporter can reserve a listed batch.
export function checkCanReserveBatch({ batch, role, blocked }) {
  if (role !== "TRANSPORTER")
    return deny("NOT_TRANSPORTER", "caller is not a transporter");
  if (!batch || batch.status !== "Listed") {
    return deny("BATCH_NOT_LISTED", "batch not listed for pickup");
  }
  if (blocked) {
    return deny(
      "RESERVATION_BLOCKED",
      "transporter already gave up this batch",
    );
  }
  return allow();
}

// Checks that the reserving transporter or the custodian can release a reservation.
export function checkCanReleaseBatch({ batch, actor }) {
  if (!batch || batch.status !== "Reserved")
    return deny("BATCH_NOT_RESERVED", "batch not reserved");
  if (
    !sameParticipant(batch.reservedBy, actor) &&
    !sameParticipant(batch.custodian, actor)
  ) {
    return deny("CANNOT_RELEASE", "caller cannot release this reservation");
  }
  return allow();
}

// Checks that the transporter holding the reservation can claim the batch.
export function checkCanClaimBatch({ batch, actor, role }) {
  if (role !== "TRANSPORTER")
    return deny("NOT_TRANSPORTER", "caller is not a transporter");
  if (!batch || batch.status !== "Reserved") {
    return deny("BATCH_NOT_RESERVED", "batch not reserved for pickup");
  }
  if (!sameParticipant(batch.reservedBy, actor)) {
    return deny(
      "BATCH_RESERVED_BY_OTHER",
      "batch reserved by another transporter",
    );
  }
  return allow();
}

// Checks that the carrying transporter can hand the batch to the next stage's role.
export function checkCanInitiateHandover({ batch, actor, role, targetRole }) {
  if (!batch || !batchExists(batch))
    return deny("BATCH_NOT_FOUND", "batch not found");
  if (!sameAddress(batch.custodian, actor)) {
    return deny("NOT_CUSTODIAN", "caller is not current custodian");
  }
  if (role !== "TRANSPORTER")
    return deny("NOT_TRANSPORTER", "caller is not a transporter");
  if (batch.status !== "Created") {
    return deny(
      "BATCH_NOT_HANDOVER_READY",
      "batch not in a handover-ready state",
    );
  }
  const expectedRole = getNextStageRole(batch.stage);
  if (!expectedRole)
    return deny("BATCH_AT_FINAL_STAGE", "no stage after retailer");
  if (targetRole !== expectedRole)
    return deny("TARGET_WRONG_ROLE", "target is not the next stage");
  return allow();
}

// Checks that the pending target can confirm receipt of a batch.
export function checkCanConfirmReceipt({ batch, actor }) {
  if (!batch || batch.status !== "PendingHandover") {
    return deny("NO_PENDING_HANDOVER", "batch not pending handover");
  }
  if (!sameAddress(batch.pendingTarget, actor)) {
    return deny("NOT_PENDING_TARGET", "caller is not the pending target");
  }
  return allow();
}
