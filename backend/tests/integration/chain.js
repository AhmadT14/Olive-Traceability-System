import { randomBytes } from "node:crypto";
import { Wallet, ZeroAddress, hexlify, id } from "ethers";
import {
  decodeCustodyTx,
  getBatch,
  getBatchHistory,
  getRegistryOwner,
  hasAdminRole,
  hasRole,
} from "../../src/chain/reader.js";
import { simulateTransaction } from "../../src/chain/simulate.js";
import { db } from "../../src/db/db.js";
import { participantProfiles, participants } from "../../src/db/schema.js";

const EMPTY_BATCH = {
  status: "None",
  stage: "Farm",
  custodian: ZeroAddress,
  pendingTarget: ZeroAddress,
  destination: ZeroAddress,
  reservedBy: ZeroAddress,
  reservedUntil: null,
};

export const newAddress = () => Wallet.createRandom().address;
const newTxHash = () => hexlify(randomBytes(32));

export function fakeChain() {
  const roles = new Map();
  const batches = new Map();
  const txs = new Map();
  const history = new Map();

  hasRole.mockImplementation(
    async (role, address) =>
      roles.get(address.toLowerCase())?.has(role) ?? false,
  );
  hasAdminRole.mockResolvedValue(false);
  getRegistryOwner.mockResolvedValue(ZeroAddress);
  getBatch.mockImplementation(
    async (batchId) => batches.get(batchId) ?? EMPTY_BATCH,
  );
  getBatchHistory.mockImplementation(
    async (batchId) => history.get(batchId) ?? [],
  );
  decodeCustodyTx.mockImplementation(
    async (hash) => txs.get(hash.toLowerCase()) ?? null,
  );
  simulateTransaction.mockImplementation(
    async (_provider, chainId, from, transaction) => ({
      ...transaction,
      value: "0",
      from,
      chainId,
      gas: "100000",
    }),
  );

  return {
    grant(address, ...names) {
      const key = address.toLowerCase();
      roles.set(key, new Set([...(roles.get(key) ?? []), ...names]));
    },
    setBatch(batchId, state) {
      batches.set(batchId, {
        ...EMPTY_BATCH,
        ...batches.get(batchId),
        ...state,
      });
    },
    mine(batchId, name, args) {
      const txHash = newTxHash();
      txs.set(txHash, {
        success: true,
        blockNumber: 1,
        events: [{ name, topics: ["0x", id(batchId)], args }],
      });
      history.set(batchId, [
        ...(history.get(batchId) ?? []),
        { name, txHash, blockNumber: 1, args },
      ]);
      return txHash;
    },
  };
}

export async function addParticipant(address, profile = {}) {
  const walletAddress = address.toLowerCase();
  await db.insert(participants).values({ walletAddress });
  await db.insert(participantProfiles).values({
    walletAddress,
    name: profile.name ?? `Participant ${walletAddress.slice(2, 8)}`,
    availability: profile.availability ?? "available",
  });
}
