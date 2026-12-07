import { id, ZeroHash } from "ethers";

export const Status = [
  "None",
  "Created",
  "Listed",
  "PendingHandover",
  "Reserved",
];
export const Stage = [
  "Farm",
  "Mill",
  "Storage",
  "Exporter",
  "Importer",
  "Retailer",
];
export const RoleNames = [
  "FARMER",
  "TRANSPORTER",
  "MILL",
  "STORAGE",
  "EXPORTER",
  "IMPORTER",
  "RETAILER",
];

export const ROLES = Object.fromEntries(
  RoleNames.map((name) => [name, id(`${name}_ROLE`)]),
);

export const StageRole = {
  Farm: "FARMER",
  Mill: "MILL",
  Storage: "STORAGE",
  Exporter: "EXPORTER",
  Importer: "IMPORTER",
  Retailer: "RETAILER",
};

// Tells whether a batch read from the chain exists.
export const batchExists = (batch) => batch.status !== Status[0];

// Tells whether a batch is listed or reserved for pickup.
export const isListedForPickup = (batch) =>
  batch.status === "Listed" || batch.status === "Reserved";

const ROLE_BY_HASH = new Map([
  [ZeroHash, "ADMIN"],
  ...Object.entries(ROLES).map(([name, hash]) => [hash, name]),
]);

// Maps a role hash to its role name, or returns the hash if unknown.
export const roleName = (hash) =>
  ROLE_BY_HASH.get(String(hash).toLowerCase()) ?? String(hash);
