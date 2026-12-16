import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { config } from "../../src/config.js";
import { db } from "../../src/db/db.js";
import {
  batchEvents,
  batches,
  participantProfiles,
  pendingSaves,
  transporterJobs,
} from "../../src/db/schema.js";
import { computeRecordHash } from "../../src/hashing/canonical.js";
import { tokenFor, useApp } from "./app.js";
import { addParticipant, fakeChain, newAddress } from "./chain.js";

const request = useApp();

const BATCH = "JEN-2026-4MXP";
const FARMER = newAddress();
const MILL = newAddress();
const STORAGE = newAddress();
const TRANSPORTER = newAddress();
const OTHER = newAddress();

const harvest = {
  harvest_date: "2026-10-01",
  location: "nablus",
  olive_type: "nabali",
  quantity: "1200.50",
  cultivation_method: "organic",
  irrigation_method: "rain_fed",
  fertilizer_details: "compost",
  pesticide_details: "none",
  harvesting_method: "hand_picked",
  quality_details: "grade A",
};
const intake = {
  arrival_condition: "good",
  quantity_received: "1190.00",
  olive_quality: "grade_a",
  storage_condition: "cool_ventilated_hall",
};
const listing = {
  pressing_date: "2026-10-05",
  extraction_method: "two_phase",
  output_quantity: "200.00",
  oil_quality: "extra_virgin",
  packaging_details: "drums",
  qr_code_reference: "QR-INT-1",
};

let chain;
const as = (address) => ({ token: tokenFor(address) });
const rows = (table) => db.select().from(table).where(eq(table.batchId, BATCH));

beforeEach(async () => {
  chain = fakeChain();
  chain.grant(FARMER, "FARMER");
  chain.grant(MILL, "MILL");
  chain.grant(STORAGE, "STORAGE");
  chain.grant(TRANSPORTER, "TRANSPORTER");
  for (const address of [FARMER, MILL, STORAGE, TRANSPORTER]) {
    await addParticipant(address);
  }
});

const prepareFarm = (body = {}) =>
  request("POST", "/batches/prepare", {
    ...as(FARMER),
    body: { batchId: BATCH, destinationAddress: MILL, ...harvest, ...body },
  });

function mineCreate(record = harvest, farmer = FARMER) {
  return chain.mine(BATCH, "BatchCreated", {
    farmer,
    destinationAddress: MILL,
    harvestDataHash: computeRecordHash("farm", record),
  });
}

const saveFarm = (txHash, record = harvest, caller = FARMER) =>
  request("POST", "/batches", {
    ...as(caller),
    body: { txHash, batchId: BATCH, ...record },
  });

describe("farm create", () => {
  it("prepare returns the createBatch transaction and keeps a draft", async () => {
    const { status, body } = await prepareFarm();
    expect(status).toBe(200);
    expect(body).toMatchObject({
      batchId: BATCH,
      destinationAddress: MILL.toLowerCase(),
      destinationRole: "MILL",
      dataHash: computeRecordHash("farm", harvest),
    });
    expect(body.transaction).toMatchObject({
      to: config.BATCH_CUSTODY_ADDRESS,
      from: FARMER,
    });

    const [draft] = await rows(pendingSaves);
    expect(draft).toMatchObject({
      walletAddress: FARMER.toLowerCase(),
      detailsType: "farm",
      dataHash: body.dataHash,
      status: "pending",
    });
  });

  it("prepare refuses a caller without the farmer role", async () => {
    const { status, body } = await request("POST", "/batches/prepare", {
      ...as(OTHER),
      body: { batchId: BATCH, destinationAddress: MILL, ...harvest },
    });
    expect(status).toBe(403);
    expect(body.error).toBe("caller is not a farmer");
  });

  it("prepare refuses a batch id already on chain", async () => {
    chain.setBatch(BATCH, { status: "Listed", custodian: FARMER });
    const { status, body } = await prepareFarm();
    expect(status).toBe(409);
    expect(body.error).toBe("batch already exists");
  });

  it("prepare checks the destination", async () => {
    const unknown = await prepareFarm({ destinationAddress: OTHER });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error).toBe(
      "destination must be a registered participant",
    );

    const notMill = await prepareFarm({ destinationAddress: STORAGE });
    expect(notMill.status).toBe(400);
    expect(notMill.body.error).toBe("destination must have MILL role");

    await db
      .update(participantProfiles)
      .set({ availability: "unavailable" })
      .where(eq(participantProfiles.walletAddress, MILL.toLowerCase()));
    const closed = await prepareFarm();
    expect(closed.status).toBe(409);
    expect(closed.body.error).toBe("destination is marked unavailable");
    expect(await rows(pendingSaves)).toEqual([]);
  });

  it("save stores the batch, its record and an open job, and confirms the draft", async () => {
    await prepareFarm();
    const txHash = mineCreate();

    const { status, body } = await saveFarm(txHash);
    expect(status).toBe(201);
    expect(body).toEqual({ batchId: BATCH, txHash });

    expect(await rows(batches)).toHaveLength(1);
    const [event] = await rows(batchEvents);
    expect(event).toMatchObject({
      eventTxHash: txHash,
      contractEvent: "BatchCreated",
      detailsType: "farm",
      details: harvest,
    });
    const [job] = await rows(transporterJobs);
    expect(job).toMatchObject({
      sourceParty: FARMER.toLowerCase(),
      destinationParty: MILL.toLowerCase(),
      status: "available",
      listingTxHash: txHash,
    });
    const [draft] = await rows(pendingSaves);
    expect(draft).toMatchObject({ status: "confirmed", txHash });
  });

  it("save a second time is a 409 and writes nothing more", async () => {
    const txHash = mineCreate();
    expect((await saveFarm(txHash)).status).toBe(201);
    const again = await saveFarm(txHash);
    expect(again.status).toBe(409);
    expect(again.body.error).toBe("batch already recorded off-chain");
    expect(await rows(batchEvents)).toHaveLength(1);
    expect(await rows(transporterJobs)).toHaveLength(1);
  });

  it("save with details that differ from the mined hash is a 409", async () => {
    const txHash = mineCreate();
    const { status, body } = await saveFarm(txHash, {
      ...harvest,
      location: "jenin",
    });
    expect(status).toBe(409);
    expect(body.error).toBe("record does not match the on-chain hash");
    expect(await rows(batches)).toEqual([]);
  });

  it("save of a transaction another farmer sent is a 403", async () => {
    chain.grant(OTHER, "FARMER");
    const txHash = mineCreate(harvest, FARMER);
    const { status, body } = await saveFarm(txHash, harvest, OTHER);
    expect(status).toBe(403);
    expect(body.error).toBe("batch transaction was not submitted by caller");
    expect(await rows(batches)).toEqual([]);
  });

  it("save of a transaction that was never mined is a 404", async () => {
    const { status } = await saveFarm(`0x${"0".repeat(64)}`);
    expect(status).toBe(404);
  });
});

async function createdAndDelivered() {
  expect((await saveFarm(mineCreate())).status).toBe(201);
  await db
    .update(transporterJobs)
    .set({ status: "handover_pending", transporter: TRANSPORTER.toLowerCase() })
    .where(eq(transporterJobs.batchId, BATCH));
  chain.setBatch(BATCH, {
    status: "PendingHandover",
    stage: "Farm",
    custodian: TRANSPORTER,
    pendingTarget: MILL,
  });
}

function mineIntake(record = intake) {
  return chain.mine(BATCH, "ReceiptConfirmed", {
    newCustodian: MILL,
    intakeDataHash: computeRecordHash("mill_olive", record),
  });
}

const saveIntake = (txHash, record = intake) =>
  request("POST", `/batches/${BATCH}/mill-intake`, {
    ...as(MILL),
    body: { txHash, ...record },
  });

describe("mill intake", () => {
  beforeEach(createdAndDelivered);

  it("prepare-receipt returns the confirmReceipt transaction for the pending target", async () => {
    const { status, body } = await request("POST", "/batches/prepare-receipt", {
      ...as(MILL),
      body: { batchId: BATCH, ...intake },
    });
    expect(status).toBe(200);
    expect(body.dataHash).toBe(computeRecordHash("mill_olive", intake));
    const drafts = await rows(pendingSaves);
    expect(drafts.some((d) => d.detailsType === "mill_intake")).toBe(true);
  });

  it("prepare-receipt refuses a mill that is not the pending target", async () => {
    const otherMill = newAddress();
    chain.grant(otherMill, "MILL");
    const { status, body } = await request("POST", "/batches/prepare-receipt", {
      ...as(otherMill),
      body: { batchId: BATCH, ...intake },
    });
    expect(status).toBe(409);
    expect(body.error).toBe("caller is not the pending target");
  });

  it("save records the intake and completes the transporter job", async () => {
    chain.setBatch(BATCH, {
      status: "Claimed",
      stage: "Mill",
      custodian: MILL,
    });
    const txHash = mineIntake();
    const { status } = await saveIntake(txHash);
    expect(status).toBe(201);

    const intakeRow = (await rows(batchEvents)).find(
      (e) => e.detailsType === "mill_intake",
    );
    expect(intakeRow).toMatchObject({ eventTxHash: txHash, details: intake });
    const [job] = await rows(transporterJobs);
    expect(job).toMatchObject({ status: "completed", receiptTxHash: txHash });
  });

  it("save before the mill holds the batch is a 409", async () => {
    const { status, body } = await saveIntake(mineIntake());
    expect(status).toBe(409);
    expect(body.error).toBe("caller is not the confirmed receipt custodian");
  });

  it("the generic receipt route refuses the mill's receipt", async () => {
    chain.setBatch(BATCH, {
      status: "Claimed",
      stage: "Mill",
      custodian: MILL,
    });
    const { status, body } = await request(
      "POST",
      `/batches/${BATCH}/receipt`,
      { ...as(MILL), body: { txHash: mineIntake(), ...intake } },
    );
    expect(status).toBe(409);
    expect(body.code).toBe("RECEIPT_NOT_DEFINED_FOR_STAGE");
    expect(await rows(batchEvents)).toHaveLength(1);
  });
});

const pickup = {
  truck_details: "Truck 7",
  quantity_picked_up: "100.00",
  loading_details: "loaded",
  transport_conditions: "cool",
  pickup_condition: "good",
  olive_condition: "fresh",
};
const delivery = {
  quantity_delivered: "99.50",
  unloading_details: "unloaded",
  transport_conditions: "cool",
  olive_condition: "fresh",
};
const storageReceipt = {
  quantity_received: "19.90",
  storage_start_date: "2026-10-08",
  expected_duration: 90,
  conditions: "cool",
  product_condition: "good",
};

describe("saving a record twice", () => {
  const saveTwice = async (path, caller, body) => {
    const first = await request("POST", path, { ...as(caller), body });
    expect(first.status).toBe(201);
    return request("POST", path, { ...as(caller), body });
  };

  async function claimed() {
    expect((await saveFarm(mineCreate())).status).toBe(201);
    chain.setBatch(BATCH, {
      status: "Claimed",
      stage: "Farm",
      custodian: TRANSPORTER,
    });
    return chain.mine(BATCH, "BatchClaimed", {
      transporter: TRANSPORTER,
      intakeDataHash: computeRecordHash("transporter_olive", pickup),
    });
  }

  it("a second claim save is RECORD_ALREADY_RECORDED", async () => {
    const txHash = await claimed();
    const again = await saveTwice(
      `/batches/${BATCH}/transporter-claim`,
      TRANSPORTER,
      { txHash, ...pickup },
    );
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("RECORD_ALREADY_RECORDED");
  });

  it("a second handover save is RECORD_ALREADY_RECORDED", async () => {
    const claimTx = await claimed();
    expect(
      (
        await request("POST", `/batches/${BATCH}/transporter-claim`, {
          ...as(TRANSPORTER),
          body: { txHash: claimTx, ...pickup },
        })
      ).status,
    ).toBe(201);
    chain.setBatch(BATCH, {
      status: "PendingHandover",
      stage: "Farm",
      custodian: TRANSPORTER,
      pendingTarget: MILL,
    });
    const txHash = chain.mine(BATCH, "HandoverInitiated", {
      currentCustodian: TRANSPORTER,
      targetAddress: MILL,
      outgoingDataHash: computeRecordHash(
        "transporter_olive_outgoing",
        delivery,
      ),
    });
    const again = await saveTwice(
      `/batches/${BATCH}/transporter-handover`,
      TRANSPORTER,
      { txHash, ...delivery },
    );
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("RECORD_ALREADY_RECORDED");
  });

  it("a second receipt save is RECORD_ALREADY_RECORDED", async () => {
    expect((await saveFarm(mineCreate())).status).toBe(201);
    await db
      .update(transporterJobs)
      .set({
        status: "handover_pending",
        transporter: TRANSPORTER.toLowerCase(),
        destinationParty: STORAGE.toLowerCase(),
      })
      .where(eq(transporterJobs.batchId, BATCH));
    chain.setBatch(BATCH, {
      status: "Claimed",
      stage: "Storage",
      custodian: STORAGE,
    });
    const txHash = chain.mine(BATCH, "ReceiptConfirmed", {
      newCustodian: STORAGE,
      intakeDataHash: computeRecordHash("storage", storageReceipt),
    });
    const again = await saveTwice(`/batches/${BATCH}/receipt`, STORAGE, {
      txHash,
      ...storageReceipt,
    });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("RECORD_ALREADY_RECORDED");
  });
});

describe("mill listing", () => {
  beforeEach(async () => {
    await createdAndDelivered();
    chain.setBatch(BATCH, {
      status: "Claimed",
      stage: "Mill",
      custodian: MILL,
    });
    expect((await saveIntake(mineIntake())).status).toBe(201);
  });

  const prepareListing = () =>
    request("POST", "/batches/prepare-listing", {
      ...as(MILL),
      body: { batchId: BATCH, destinationAddress: STORAGE, ...listing },
    });

  it("prepare-listing returns the postForPickup transaction to storage", async () => {
    const { status, body } = await prepareListing();
    expect(status).toBe(200);
    expect(body).toMatchObject({
      destinationAddress: STORAGE.toLowerCase(),
      destinationRole: "STORAGE",
      dataHash: computeRecordHash("mill_oil", listing),
    });
  });

  it("prepare-listing needs the mill intake saved first", async () => {
    await db.delete(transporterJobs);
    await db
      .delete(batchEvents)
      .where(eq(batchEvents.detailsType, "mill_intake"));
    const { status, body } = await prepareListing();
    expect(status).toBe(409);
    expect(body.error).toBe(
      "no mill intake recorded off-chain for this batch yet",
    );
  });

  it("save records the listing and opens a job to storage", async () => {
    chain.setBatch(BATCH, { status: "Listed", destination: STORAGE });
    const txHash = chain.mine(BATCH, "BatchListed", {
      custodian: MILL,
      destinationAddress: STORAGE,
      outgoingDataHash: computeRecordHash("mill_oil", listing),
    });
    const { status } = await request(
      "POST",
      `/batches/${BATCH}/mill-outgoing`,
      {
        ...as(MILL),
        body: { txHash, ...listing },
      },
    );
    expect(status).toBe(201);

    const jobs = await rows(transporterJobs);
    expect(jobs.find((j) => j.listingTxHash === txHash)).toMatchObject({
      sourceParty: MILL.toLowerCase(),
      destinationParty: STORAGE.toLowerCase(),
      status: "available",
    });
  });

  it("save by someone who is not the custodian is a 403", async () => {
    const otherMill = newAddress();
    chain.grant(otherMill, "MILL");
    chain.setBatch(BATCH, { status: "Listed", destination: STORAGE });
    const { status, body } = await request(
      "POST",
      `/batches/${BATCH}/mill-outgoing`,
      {
        ...as(otherMill),
        body: { txHash: `0x${"1".repeat(64)}`, ...listing },
      },
    );
    expect(status).toBe(403);
    expect(body.error).toBe("caller is not current custodian");
  });
});
