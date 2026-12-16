import { eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "../db.js";
import { likePattern } from "./like.js";
import { participantProfiles, participants } from "../schema.js";

function findByWallet(walletAddress, exec = db) {
  return exec
    .select({ walletAddress: participants.walletAddress })
    .from(participants)
    .where(eq(participants.walletAddress, walletAddress))
    .limit(1);
}

export async function exists(walletAddress, exec = db) {
  const rows = await findByWallet(walletAddress, exec);
  return rows.length > 0;
}

// Undefined when the wallet is not a stored participant; otherwise its
// availability (null when the profile never set one).
export async function findAvailability(walletAddress, exec = db) {
  const rows = await exec
    .select({ availability: participantProfiles.availability })
    .from(participants)
    .leftJoin(
      participantProfiles,
      eq(participantProfiles.walletAddress, participants.walletAddress),
    )
    .where(eq(participants.walletAddress, walletAddress))
    .limit(1);
  return rows[0];
}

export function listWithNames(exec = db) {
  return exec
    .select({
      address: participants.walletAddress,
      name: participantProfiles.name,
      availability: participantProfiles.availability,
    })
    .from(participants)
    .leftJoin(
      participantProfiles,
      eq(participantProfiles.walletAddress, participants.walletAddress),
    );
}

export function listWithNamesByWallets(wallets, exec = db) {
  if (wallets.length === 0) return Promise.resolve([]);
  return exec
    .select({
      walletAddress: participants.walletAddress,
      name: participantProfiles.name,
    })
    .from(participants)
    .leftJoin(
      participantProfiles,
      eq(participantProfiles.walletAddress, participants.walletAddress),
    )
    .where(inArray(participants.walletAddress, wallets));
}

export async function findProfile(walletAddress, exec = db) {
  const rows = await exec
    .select()
    .from(participantProfiles)
    .where(eq(participantProfiles.walletAddress, walletAddress))
    .limit(1);
  return rows[0];
}

export async function updateProfile(walletAddress, patch, exec = db) {
  const rows = await exec
    .update(participantProfiles)
    .set(patch)
    .where(eq(participantProfiles.walletAddress, walletAddress))
    .returning();
  return rows[0];
}

export function listDirectory({ query } = {}, exec = db) {
  const pattern = query ? likePattern(query) : null;
  return exec
    .select({
      address: participants.walletAddress,
      name: participantProfiles.name,
      location: participantProfiles.location,
      availability: participantProfiles.availability,
      licenseCertificate: participantProfiles.licenseCertificate,
      certificateFiles: participantProfiles.certificateFiles,
    })
    .from(participants)
    .leftJoin(
      participantProfiles,
      eq(participantProfiles.walletAddress, participants.walletAddress),
    )
    .where(
      pattern
        ? or(
            ilike(participantProfiles.name, pattern),
            ilike(participantProfiles.location, pattern),
            ilike(participants.walletAddress, pattern),
          )
        : undefined,
    )
    .orderBy(participants.walletAddress);
}

export function insertIgnore(walletAddress, exec = db) {
  return exec
    .insert(participants)
    .values({ walletAddress })
    .onConflictDoNothing();
}

export function upsertProfile(values, updates, exec = db) {
  return exec.insert(participantProfiles).values(values).onConflictDoUpdate({
    target: participantProfiles.walletAddress,
    set: updates,
  });
}

// Name and location only, the fields safe to show publicly, for many wallets
// at once. Wallets without a profile are simply absent from the result.
export function findPublicProfiles(walletAddresses, exec = db) {
  if (walletAddresses.length === 0) return Promise.resolve([]);
  return exec
    .select({
      address: participantProfiles.walletAddress,
      name: participantProfiles.name,
      location: participantProfiles.location,
    })
    .from(participantProfiles)
    .where(inArray(participantProfiles.walletAddress, walletAddresses));
}
