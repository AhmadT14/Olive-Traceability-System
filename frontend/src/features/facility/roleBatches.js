import { isZeroAddress } from "../../utils/format";
import { FACILITIES } from "./config";

// A wallet can hold several roles, and GET /me/batches and the chain only know
// the wallet. These pick what belongs to one facility role.

// The batch stands in this role's facility. One with a destination is being
// carried by a transporter: the contract clears the destination on receipt.
export const isInFacility = (role, batch) =>
  batch.stage === FACILITIES[role].stage &&
  batch.status === "Created" &&
  isZeroAddress(batch.destination);

// The GET /me/batches answer, with only the batches of this role.
export function batchesOfRole(role, mine) {
  const { stage, from } = FACILITIES[role];
  return {
    awaitingMyConfirmation: mine.awaitingMyConfirmation.filter(
      (b) => b.stage === from,
    ),
    holding: mine.holding.filter((b) => isInFacility(role, b)),
    listedByMe: mine.listedByMe.filter((b) => b.stage === stage),
  };
}
