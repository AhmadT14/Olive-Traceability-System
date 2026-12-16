import { getAddress, id, zeroPadValue, ZeroHash } from "ethers";
import { config } from "../config.js";
import { registry, batchCustody, provider } from "./contracts.js";
import { roleName, ROLES, Status, Stage } from "./enums.js";
import { sameAddress } from "./addresses.js";
import { eventArgsToObject } from "./eventArgs.js";
import { readInPages } from "./logPages.js";
import { applyReservationDeadline } from "./reservations.js";

export { ROLES };

// Reads a batch's on-chain state, including destination and reservation.
export async function getBatch(batchId) {
  const [batch, destination, reservedBy, reservedUntil] = await Promise.all([
    batchCustody.batches(batchId),
    batchCustody.destinations(batchId),
    batchCustody.reservedBy(batchId),
    batchCustody.reservedUntil(batchId),
  ]);
  const status = Status[Number(batch.status)];
  const chainNowMs = status === "Reserved" ? await getChainTimeMs() : undefined;
  return applyReservationDeadline(
    {
      status,
      stage: Stage[Number(batch.stage)],
      custodian: batch.custodian,
      pendingTarget: batch.pendingTarget,
      destination,
      reservedBy,
    },
    reservedUntil,
    chainNowMs,
  );
}

export async function getChainTimeMs() {
  const block = await provider.send("eth_getBlockByNumber", ["latest", false]);
  return Number(block.timestamp) * 1000;
}

// Reads the contract's reservation time to live.
export const getReservationTtl = () => batchCustody.RESERVATION_TTL();

export const isReservationBlocked = (batchId, address) =>
  batchCustody.isReservationBlocked(batchId, address);

// Checks whether an address holds a named role in the registry.
export function hasRole(roleName, address) {
  return registry.hasRole(ROLES[roleName], address);
}

// Checks whether an address holds the registry admin role.
export function hasAdminRole(address) {
  return registry.hasRole(ZeroHash, address);
}

export const getRegistryOwner = () => registry.owner();

export const getAdmins = async () => [
  ...(await registry.getRoleMembers(ZeroHash)),
];

// Fetches a tx receipt and decodes the logs emitted by one contract.
async function decodeReceipt(contract, txHash, toEvent) {
  const receipt = await provider.getTransactionReceipt(txHash);
  if (!receipt) return null;

  const events = receipt.logs
    .filter((log) => sameAddress(log.address, contract.target))
    .flatMap((log) => {
      const parsed = contract.interface.parseLog(log);
      return parsed ? [toEvent(parsed, log)] : [];
    });

  return {
    success: receipt.status === 1,
    blockNumber: receipt.blockNumber,
    events,
  };
}

// Decodes the BatchCustody events of a mined transaction.
export function decodeCustodyTx(txHash) {
  return decodeReceipt(batchCustody, txHash, (parsed, log) => ({
    name: parsed.name,
    fragment: parsed.fragment,
    args: parsed.args,
    topics: log.topics,
  }));
}

// Decodes the ParticipantRegistry events of a mined transaction.
export function decodeRegistryTx(txHash) {
  return decodeReceipt(registry, txHash, (parsed) => ({
    name: parsed.name,
    args: parsed.args,
  }));
}

// Reads a contract's logs matching topics from the deploy block to the latest block.
async function readContractLogs(contract, topics) {
  const toBlock = await provider.getBlockNumber();
  return readInPages(
    (fromBlock, to) =>
      provider.getLogs({
        address: contract.target,
        topics,
        fromBlock,
        toBlock: to,
      }),
    {
      fromBlock: config.DEPLOY_BLOCK,
      toBlock,
      pageSize: config.LOG_BLOCK_RANGE,
    },
  );
}

// Reads BatchCustody logs matching topics.
const readCustodyLogs = (topics) => readContractLogs(batchCustody, topics);

// Parses a BatchCustody log keyed by batch ID, or returns null for other logs.
function parseBatchLog(log) {
  const parsed = batchCustody.interface.parseLog(log);
  if (!parsed || parsed.fragment.inputs[0]?.name !== "batchId") return null;
  return {
    name: parsed.name,
    txHash: log.transactionHash.toLowerCase(),
    blockNumber: log.blockNumber,
    logIndex: log.index,
    batchTopic: log.topics[1].toLowerCase(),
    args: eventArgsToObject(parsed),
  };
}

// Parses batch logs and drops the ones that are not batch events.
const parseBatchLogs = (logs) => logs.map(parseBatchLog).filter(Boolean);

// Fetches the timestamp of each distinct block the events are in.
async function readBlockTimes(events) {
  const numbers = [...new Set(events.map((event) => event.blockNumber))];
  const blocks = await Promise.all(numbers.map((n) => provider.getBlock(n)));
  return new Map(
    blocks.map((block, index) => [numbers[index], block.timestamp]),
  );
}

// Pads an address into a 32-byte log topic.
const addressTopic = (address) => zeroPadValue(address.toLowerCase(), 32);

// Returns all custody events of one batch in chain order.
export async function getBatchHistory(batchId) {
  const events = parseBatchLogs(await readCustodyLogs([null, id(batchId)]));
  return events.map(({ name, txHash, blockNumber, args }) => ({
    name,
    txHash,
    blockNumber,
    args,
  }));
}

// Returns the BatchCreated events of a farmer with their block times.
export async function getBatchCreatedEvents(address) {
  const topic = batchCustody.interface.getEvent("BatchCreated").topicHash;
  const events = parseBatchLogs(
    await readCustodyLogs([topic, null, addressTopic(address)]),
  );
  const times = await readBlockTimes(events);
  return events.map(({ txHash, blockNumber }) => ({
    txHash,
    blockNumber,
    timestamp: times.get(blockNumber),
  }));
}

// Returns the batch topics of every batch an address appears in.
export async function getBatchTopicsForAddress(address) {
  const topic = addressTopic(address);
  const pages = await Promise.all([
    readCustodyLogs([null, null, topic]),
    readCustodyLogs([null, null, null, topic]),
  ]);
  return new Set(parseBatchLogs(pages.flat()).map((event) => event.batchTopic));
}

const ACTOR_ARGS = {
  BatchCreated: "farmer",
  BatchListed: "custodian",
  BatchReserved: "transporter",
  ReservationReleased: "releasedBy",
  BatchClaimed: "transporter",
  HandoverInitiated: "currentCustodian",
  ReceiptConfirmed: "newCustodian",
};

// Returns the custody events an address performed, newest first, with block times.
export async function getEventsByActor(address) {
  const topic = addressTopic(address);
  const released = batchCustody.interface.getEvent(
    "ReservationReleased",
  ).topicHash;
  const pages = await Promise.all([
    readCustodyLogs([null, null, topic]),
    readCustodyLogs([released, null, null, topic]),
  ]);
  const seen = new Set();
  const events = parseBatchLogs(pages.flat())
    .filter((event) => {
      const actor = event.args[ACTOR_ARGS[event.name]];
      if (!actor || actor.toLowerCase() !== address.toLowerCase()) return false;
      const key = `${event.txHash}:${event.logIndex}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.blockNumber - a.blockNumber || b.logIndex - a.logIndex);
  const times = await readBlockTimes(events);
  return events.map((event) => ({
    ...event,
    blockTime: new Date(times.get(event.blockNumber) * 1000),
  }));
}

// Returns every custody event with its block time.
export async function getCustodyEvents() {
  const events = parseBatchLogs(await readCustodyLogs([]));
  const times = await readBlockTimes(events);
  return events.map(({ name, ...event }) => ({
    ...event,
    eventName: name,
    blockTime: new Date(times.get(event.blockNumber) * 1000),
  }));
}

const ROLE_CHANGE_ACTIONS = { RoleGranted: "granted", RoleRevoked: "revoked" };

// Returns role grants and revocations, optionally for one address, newest first.
export async function getRoleChanges(address) {
  const eventTopics = Object.keys(ROLE_CHANGE_ACTIONS).map(
    (name) => registry.interface.getEvent(name).topicHash,
  );
  const logs = await readContractLogs(
    registry,
    address ? [eventTopics, null, addressTopic(address)] : [eventTopics],
  );
  const changes = logs.flatMap((log) => {
    const parsed = registry.interface.parseLog(log);
    const action = parsed && ROLE_CHANGE_ACTIONS[parsed.name];
    if (!action) return [];
    return [
      {
        action,
        role: roleName(parsed.args.role),
        address: getAddress(parsed.args.account),
        by: getAddress(parsed.args.sender),
        txHash: log.transactionHash.toLowerCase(),
        blockNumber: log.blockNumber,
        logIndex: log.index,
      },
    ];
  });
  const times = await readBlockTimes(changes);
  return changes
    .sort((a, b) => b.blockNumber - a.blockNumber || b.logIndex - a.logIndex)
    .map(({ logIndex: _logIndex, ...change }) => ({
      ...change,
      at: new Date(times.get(change.blockNumber) * 1000).toISOString(),
    }));
}
