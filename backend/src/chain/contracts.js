import { readFileSync } from "node:fs";
import { Contract, FetchRequest } from "ethers";
import { config } from "../config.js";
import { TimedJsonRpcProvider } from "./timedProvider.js";

// Reads a contract ABI from the synced abis folder.
const loadAbi = (name) =>
  JSON.parse(
    readFileSync(new URL(`./abis/${name}.json`, import.meta.url), "utf8"),
  );

const RPC_TIMEOUT_MS = 10_000;

const rpcRequest = new FetchRequest(config.RPC_URL);
rpcRequest.timeout = RPC_TIMEOUT_MS;

export const provider = new TimedJsonRpcProvider(rpcRequest, config.CHAIN_ID);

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
