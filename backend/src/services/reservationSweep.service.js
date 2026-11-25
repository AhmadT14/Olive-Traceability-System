import { sameAddress } from "../chain/addresses.js";
import { getBatch } from "../chain/reader.js";
import * as participantRepository from "../db/repositories/participant.repository.js";
import * as transporterJobRepository from "../db/repositories/transporterJob.repository.js";

async function listReservedJobs() {
  const participants = await participantRepository.listWithNames();
  const reserved = [];
  for (const { address } of participants) {
    const jobs = await transporterJobRepository.listActiveForTransporter(
      address.toLowerCase(),
    );
    reserved.push(...jobs.filter((job) => job.status === "reserved"));
  }
  return reserved;
}

async function freeIfListed(job) {
  const batch = await getBatch(job.batchId);
  if (
    batch.status !== "Listed" ||
    !sameAddress(batch.custodian, job.sourceParty)
  ) {
    return false;
  }
  const freed = await transporterJobRepository.releaseReservation(
    job.id,
    job.transporter,
  );
  return freed.length > 0;
}

export async function sweepReservations() {
  let freed = 0;
  let error = null;
  for (const job of await listReservedJobs()) {
    try {
      if (await freeIfListed(job)) freed += 1;
    } catch (err) {
      error ??= err;
    }
  }
  return { freed, error };
}
