import { sameAddress } from "../chain/addresses.js";
import { getBatch } from "../chain/reader.js";
import * as transporterJobRepository from "../db/repositories/transporterJob.repository.js";

// Frees a reserved job whose reservation has expired on chain.
async function freeIfListed(job) {
  const batch = await getBatch(job.batchId);
  if (batch.status !== "Listed") return false;
  const current = await transporterJobRepository.findById(job.id);
  if (!current || !sameAddress(batch.custodian, current.sourceParty)) {
    return false;
  }
  const freed = await transporterJobRepository.releaseReservation(
    job.id,
    job.transporter,
  );
  return freed.length > 0;
}

// Frees every reserved job whose reservation has expired and counts them.
export async function sweepReservations() {
  let freed = 0;
  let error = null;
  for (const job of await transporterJobRepository.listReserved()) {
    try {
      if (await freeIfListed(job)) freed += 1;
    } catch (err) {
      error ??= err;
    }
  }
  return { freed, error };
}
