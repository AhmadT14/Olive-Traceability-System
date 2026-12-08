import { beforeEach, describe, expect, it } from "vitest";
import { Wallet, ZeroAddress, id } from "ethers";
import {
  decodeCustodyTx,
  getBatch,
  getBatchHistory,
  hasRole,
} from "../../src/chain/reader.js";
import { db } from "../../src/db/db.js";
import {
  batchEvents,
  batches,
  participantProfiles,
  participants,
} from "../../src/db/schema.js";
import { computeRecordHash } from "../../src/hashing/canonical.js";
import { useApp } from "./app.js";

const request = useApp();

const FARMER = Wallet.createRandom().address;
const MILL = Wallet.createRandom().address;
const TX = `0x${"a1".repeat(32)}`;
const LONG_ID = "B".repeat(65);

const listedBatch = {
  status: "Listed",
  stage: "Farm",
  custodian: FARMER,
  pendingTarget: ZeroAddress,
  destination: MILL,
  reservedBy: ZeroAddress,
  reservedUntil: null,
};

const record = { harvest_date: "2026-10-01", location: "Nablus" };
const createdEvent = {
  name: "BatchCreated",
  txHash: TX,
  blockNumber: 7,
  args: {
    batchId: id("NAB-2026-7K3Q"),
    farmer: FARMER,
    destinationAddress: MILL,
    harvestDataHash: computeRecordHash("farm", record),
  },
};
const storeDetails = (details) =>
  db.insert(batchEvents).values({
    eventTxHash: TX,
    batchId: "NAB-2026-7K3Q",
    contractEvent: "BatchCreated",
    detailsType: "farm",
    payloadVersion: 1,
    details,
  });

beforeEach(async () => {
  await db.insert(batches).values({ batchId: "NAB-2026-7K3Q" });
  await storeDetails(record);
  await db.insert(participants).values({ walletAddress: FARMER.toLowerCase() });
  await db.insert(participantProfiles).values({
    walletAddress: FARMER.toLowerCase(),
    name: "Olive Farm",
    location: "Jenin",
  });

  getBatch.mockResolvedValue(listedBatch);
  getBatchHistory.mockResolvedValue([createdEvent]);
  decodeCustodyTx.mockResolvedValue({
    success: true,
    blockNumber: 7,
    events: [{ ...createdEvent, topics: ["0x", id("NAB-2026-7K3Q")] }],
  });
});

describe("GET /batches/:id/chain", () => {
  it("returns the contract state with the batch id", async () => {
    const { status, body } = await request(
      "GET",
      "/batches/NAB-2026-7K3Q/chain",
    );
    expect(status).toBe(200);
    expect(body).toEqual({ batchId: "NAB-2026-7K3Q", ...listedBatch });
    expect(getBatch).toHaveBeenCalledWith("NAB-2026-7K3Q");
  });

  it("answers 404 for a batch that is not on chain", async () => {
    getBatch.mockResolvedValue({ ...listedBatch, status: "None" });
    const { status, body } = await request(
      "GET",
      "/batches/NAB-2026-7K3Q/chain",
    );
    expect(status).toBe(404);
    expect(body.error).toBe("batch not found on chain");
  });

  it("answers 400 for a batch id over 64 characters", async () => {
    const { status, body } = await request("GET", `/batches/${LONG_ID}/chain`);
    expect(status).toBe(400);
    expect(body.error).toBe("invalid batch id");
    expect(getBatch).not.toHaveBeenCalled();
  });

  it("answers 500 without details when the chain read fails", async () => {
    getBatch.mockRejectedValue(new Error("rpc down at 10.0.0.5"));
    const { status, body } = await request(
      "GET",
      "/batches/NAB-2026-7K3Q/chain",
    );
    expect(status).toBe(500);
    expect(body).toEqual({
      error: "chain read failed",
      code: "INTERNAL_ERROR",
    });
  });
});

describe("GET /batches/:id/history", () => {
  it("joins chain events with stored details and facility names", async () => {
    const { status, body } = await request(
      "GET",
      "/batches/NAB-2026-7K3Q/history",
    );
    expect(status).toBe(200);
    expect(body.batchId).toBe("NAB-2026-7K3Q");
    expect(body.events).toHaveLength(1);
    expect(body.events[0].details).toMatchObject({
      type: "farm",
      payloadVersion: 1,
      values: record,
    });
    expect(body.participants).toEqual({
      [FARMER.toLowerCase()]: { name: "Olive Farm", location: "Jenin" },
    });
  });

  it("shows an event without stored details as null details", async () => {
    await db.delete(batchEvents);
    const { body } = await request("GET", "/batches/NAB-2026-7K3Q/history");
    expect(body.events[0].details).toBeNull();
  });

  it("answers 404 for a batch with no events", async () => {
    getBatchHistory.mockResolvedValue([]);
    const { status, body } = await request(
      "GET",
      "/batches/NAB-2026-7K3Q/history",
    );
    expect(status).toBe(404);
    expect(body.error).toBe("no events found for this batch");
  });
});

describe("GET /batches/:id/verify", () => {
  it("verifies a stored record against the mined hash", async () => {
    const { status, body } = await request(
      "GET",
      "/batches/NAB-2026-7K3Q/verify",
    );
    expect(status).toBe(200);
    expect(body.integrityStatus).toBe("verified");
    expect(body.batch).toEqual({ batchId: "NAB-2026-7K3Q", ...listedBatch });
    expect(body.events[0].integrity).toEqual({
      status: "verified",
      onChainHash: createdEvent.args.harvestDataHash,
      computedHash: createdEvent.args.harvestDataHash,
    });
  });

  it("reports a changed record as a mismatch", async () => {
    await db.delete(batchEvents);
    await storeDetails({ ...record, location: "Jenin" });
    const { status, body } = await request(
      "GET",
      "/batches/NAB-2026-7K3Q/verify",
    );
    expect(status).toBe(200);
    expect(body.integrityStatus).toBe("mismatch");
    expect(body.events[0].integrity.status).toBe("hash_mismatch");
  });

  it("answers 404 for an unknown batch", async () => {
    getBatch.mockResolvedValue({ ...listedBatch, status: "None" });
    const { status } = await request("GET", "/batches/NAB-2026-7K3Q/verify");
    expect(status).toBe(404);
  });
});

describe("GET /tx/:hash", () => {
  it("decodes the transaction with lower-cased hash", async () => {
    decodeCustodyTx.mockResolvedValue({
      success: true,
      blockNumber: 7,
      events: [
        {
          name: "BatchCreated",
          fragment: { inputs: [{ name: "farmer" }, { name: "quantity" }] },
          args: [FARMER, 12n],
        },
      ],
    });
    const { status, body } = await request("GET", `/tx/${TX.toUpperCase()}`);
    expect(status).toBe(400);
    expect(body.error).toBe("invalid tx hash");

    const upper = `0x${TX.slice(2).toUpperCase()}`;
    const ok = await request("GET", `/tx/${upper}`);
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({
      hash: TX,
      success: true,
      blockNumber: 7,
      events: [
        { name: "BatchCreated", args: { farmer: FARMER, quantity: "12" } },
      ],
    });
  });

  it("answers 404 for a transaction that is not mined", async () => {
    decodeCustodyTx.mockResolvedValue(null);
    const { status, body } = await request("GET", `/tx/${TX}`);
    expect(status).toBe(404);
    expect(body.error).toBe("transaction not found or not mined yet");
  });
});

describe("GET /participants/:address/roles", () => {
  it("lists the roles the registry grants", async () => {
    hasRole.mockImplementation(
      async (role) => role === "FARMER" || role === "TRANSPORTER",
    );
    const { status, body } = await request(
      "GET",
      `/participants/${FARMER}/roles`,
    );
    expect(status).toBe(200);
    expect(body.roles.sort()).toEqual(["FARMER", "TRANSPORTER"]);
  });

  it("answers 400 for a malformed address", async () => {
    const { status, body } = await request("GET", "/participants/0x12/roles");
    expect(status).toBe(400);
    expect(body.error).toBe("invalid address");
  });
});
