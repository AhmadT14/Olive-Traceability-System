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

export const batchExists = (batch) => batch.status !== Status[0];

export const isListedForPickup = (batch) =>
  batch.status === "Listed" || batch.status === "Reserved";

const ROLE_BY_HASH = new Map([
  [ZeroHash, "ADMIN"],
  ...Object.entries(ROLES).map(([name, hash]) => [hash, name]),
]);

export const roleName = (hash) =>
  ROLE_BY_HASH.get(String(hash).toLowerCase()) ?? String(hash);
