import { readFileSync } from "node:fs";
import { Contract } from "ethers";
import { config } from "../config.js";
import { TimedJsonRpcProvider } from "./timedProvider.js";

// Reads a contract ABI from the synced abis folder.
const loadAbi = (name) =>
  JSON.parse(
    readFileSync(new URL(`./abis/${name}.json`, import.meta.url), "utf8"),
  );

export const provider = new TimedJsonRpcProvider(
  config.RPC_URL,
  config.CHAIN_ID,
);

export const registry = new Contract(
  config.REGISTRY_ADDRESS,
  loadAbi("ParticipantRegistry"),
  provider,
);

export const batchCustody = new Contract(
  config.BATCH_CUSTODY_ADDRESS,
  loadAbi("BatchCustody"),
  provider,
);
