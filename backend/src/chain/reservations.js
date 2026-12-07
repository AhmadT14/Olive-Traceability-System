import { ZeroAddress } from "ethers";

// Converts seconds since epoch to an ISO string.
const toIso = (seconds) => new Date(seconds * 1000).toISOString();

// Adds the reservation deadline to a batch, showing an expired reservation as listed.
export function applyReservationDeadline(
  state,
  reservedUntil,
  nowMs = Date.now(),
) {
  if (state.status !== "Reserved") return { ...state, reservedUntil: null };
  const deadline = Number(reservedUntil);
  if (deadline * 1000 <= nowMs) {
    return {
      ...state,
      status: "Listed",
      reservedBy: ZeroAddress,
      reservedUntil: null,
    };
  }
  return { ...state, reservedUntil: toIso(deadline) };
}

// Computes the deadline a reservation made now would get.
export const expectedReservationDeadline = (ttlSeconds, nowMs = Date.now()) =>
  toIso(Math.floor(nowMs / 1000) + Number(ttlSeconds));
