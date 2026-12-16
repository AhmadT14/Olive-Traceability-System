import {
  addTransporter,
  address,
  api,
  call,
  check,
  ids,
  newBatchId,
  openJobId,
  openJobs,
  ownJobs,
  release,
  releaseByBatch,
  reservationEvents,
  reserve,
  section,
  sendPrepared,
  step,
  uploadFile,
} from "./support.js";

async function supplyChain(batchId, attachment) {
  const olivePickup = {
    truck_details: "Truck 7",
    quantity_picked_up: 100,
    loading_details: "loaded",
    transport_conditions: "cool",
    pickup_condition: "good",
    olive_condition: "fresh",
  };
  const oilPickup = {
    truck_details: "Truck 7",
    quantity_picked_up: 100,
    loading_details: "loaded",
    transport_conditions: "cool",
    oil_condition: "clear",
    packaging_condition: "sealed_intact",
  };
  const oliveDelivery = {
    quantity_delivered: 99.5,
    unloading_details: "unloaded",
    transport_conditions: "cool",
    olive_condition: "fresh",
  };
  const oilDelivery = {
    quantity_delivered: 99.5,
    unloading_details: "unloaded",
    transport_conditions: "cool",
    oil_condition: "clear",
    packaging_condition: "sealed_intact",
  };
  const delay = {
    delay_minutes: 45,
    delay_reason: "checkpoint",
    delay_location: "huwwara",
  };
  const delayElsewhere = {
    delay_minutes: 30,
    delay_reason: "weather",
    delay_place: "Nablus-Ramallah road, near Sinjil",
    delay_latitude: 32.0325,
    delay_longitude: 35.265,
  };
  const leg = async (kind, toRole, extraDelivery = {}) => {
    const olive = kind === "olive";
    const alreadyReserved = (await ownJobs()).some(
      (j) => j.batchId === batchId && j.status === "reserved",
    );
    if (!alreadyReserved) {
      const reserved = await reserve("TRANSPORTER", await openJobId(batchId));
      check(
        `${kind} job reserved before pickup`,
        reserved.status === 200 &&
          reserved.body.status === "reserved" &&
          reserved.body.reservedAt !== null,
        JSON.stringify(reserved.body),
      );
    }
    await step(
      `${kind} claim`,
      "TRANSPORTER",
      "/batches/prepare-claim",
      { batchId, ...(olive ? olivePickup : oilPickup) },
      `/batches/${batchId}/transporter-claim`,
    );
    await step(
      `${kind} handover`,
      "TRANSPORTER",
      "/batches/prepare-handover",
      {
        batchId,
        targetAddress: address(toRole),
        ...(olive ? oliveDelivery : oilDelivery),
        ...extraDelivery,
      },
      `/batches/${batchId}/transporter-handover`,
    );
  };

  const destinations = await call("FARMER", "GET", "/destinations?role=MILL");
  check(
    "farmer can pick the mill by name",
    destinations.body.destinations?.some(
      (d) => d.name === "Al-Salam Olive Mill",
    ),
    JSON.stringify(destinations.body),
  );

  const harvest = {
    harvest_date: "2026-10-01",
    location: "nablus",
    olive_type: "nabali",
    quantity: 1200.5,
    cultivation_method: "organic",
    irrigation_method: "rain_fed",
    fertilizer_details: "compost",
    pesticide_details: "none",
    harvesting_method: "hand_picked",
    quality_details: "grade A",
    attachments: [attachment],
  };
  const { txHash: createTx } = await sendPrepared(
    "farm create",
    "FARMER",
    "/batches/prepare",
    { batchId, destinationAddress: address("MILL"), ...harvest },
  );
  const tampered = await call("FARMER", "POST", "/batches", {
    txHash: createTx,
    batchId,
    ...harvest,
    location: "jenin",
  });
  check(
    "saving details that differ from the mined hash is a 409",
    tampered.status === 409 &&
      tampered.body.error === "record does not match the on-chain hash",
    `${tampered.status} ${JSON.stringify(tampered.body)}`,
  );
  const created = await call("FARMER", "POST", "/batches", {
    txHash: createTx,
    batchId,
    ...harvest,
  });
  if (created.status !== 201) {
    throw new Error(
      `farm create: save ${created.status} ${JSON.stringify(created.body)}`,
    );
  }
  check("farmer created and listed the batch", true);

  const decoded = await api("GET", `/tx/${createTx}`);
  const createdEvent = decoded.body.events?.find(
    (e) => e.name === "BatchCreated",
  );
  check(
    "/tx decodes the mined BatchCreated event",
    decoded.status === 200 &&
      decoded.body.hash === createTx.toLowerCase() &&
      decoded.body.success === true &&
      createdEvent?.args.farmer?.toLowerCase() ===
        address("FARMER").toLowerCase(),
    JSON.stringify(decoded.body),
  );
  check(
    "/tx for a hash that was never mined is a 404",
    (await api("GET", `/tx/0x${"0".repeat(64)}`)).status === 404,
  );

  let farmerBatches = await call("FARMER", "GET", "/me/batches");
  check(
    "farmer sees it under listedByMe",
    ids(farmerBatches, "listedByMe").includes(batchId),
  );

  const jobId = await openJobId(batchId);
  check("open job board shows it as available", jobId !== undefined);
  check(
    "transporter has no job for this batch yet",
    !(await ownJobs()).some((j) => j.batchId === batchId),
  );

  await reservationRules(batchId, jobId, olivePickup);
  await leg("olive", "MILL");

  check(
    "own job is found after handover (handover_pending)",
    (await ownJobs()).find((j) => j.batchId === batchId)?.status ===
      "handover_pending",
    JSON.stringify(await ownJobs()),
  );
  check(
    "mill sees it awaitingMyConfirmation",
    ids(
      await call("MILL", "GET", "/me/batches"),
      "awaitingMyConfirmation",
    ).includes(batchId),
  );
  check(
    "transporter still holds it until the mill confirms",
    ids(await call("TRANSPORTER", "GET", "/me/batches"), "holding").includes(
      batchId,
    ),
  );

  await step(
    "mill receipt",
    "MILL",
    "/batches/prepare-receipt",
    {
      batchId,
      arrival_condition: "good",
      quantity_received: 99.5,
      olive_quality: "grade_a",
      storage_condition: "cool_ventilated_hall",
    },
    `/batches/${batchId}/mill-intake`,
  );
  check(
    "completed job drops off the transporter's list",
    !(await ownJobs()).some((j) => j.batchId === batchId),
  );
  check(
    "mill now holds the batch",
    ids(await call("MILL", "GET", "/me/batches"), "holding").includes(batchId),
  );

  await step(
    "mill listing",
    "MILL",
    "/batches/prepare-listing",
    {
      batchId,
      destinationAddress: address("STORAGE"),
      pressing_date: "2026-10-05",
      extraction_method: "two_phase",
      output_quantity: 20,
      oil_quality: "extra_virgin",
      packaging_details: "bottled",
      qr_code_reference: `QR-${batchId}`,
    },
    `/batches/${batchId}/mill-outgoing`,
  );
  await leg("oil", "STORAGE");
  await step(
    "storage receipt",
    "STORAGE",
    "/batches/prepare-receipt",
    {
      batchId,
      quantity_received: 19.9,
      storage_start_date: "2026-10-08",
      expected_duration: 90,
      conditions: "cool",
      product_condition: "good",
    },
    `/batches/${batchId}/receipt`,
  );
  await step(
    "storage listing",
    "STORAGE",
    "/batches/prepare-storage-listing",
    {
      batchId,
      destinationAddress: address("EXPORTER"),
      quantity_released: 19.9,
      storage_end_date: "2026-12-01",
      product_condition: "good",
      packaging_condition: "sealed_intact",
      loading_details: "pallet",
    },
    `/batches/${batchId}/storage-outgoing`,
  );
  await leg("oil", "EXPORTER", delay);
  await step(
    "exporter receipt",
    "EXPORTER",
    "/batches/prepare-receipt",
    {
      batchId,
      quantity_received: 19.8,
      shipment_arrival_details: "arrived",
      received_product_details: "ok",
      product_condition: "good",
    },
    `/batches/${batchId}/receipt`,
  );
  await step(
    "exporter listing",
    "EXPORTER",
    "/batches/prepare-exporter-listing",
    {
      batchId,
      destinationAddress: address("IMPORTER"),
      quantity_shipped: 19.8,
      shipment_details: "container",
      product_condition: "good",
      packaging_condition: "sealed_intact",
    },
    `/batches/${batchId}/exporter-outgoing`,
  );
  await leg("oil", "IMPORTER", delayElsewhere);
  await step(
    "importer receipt",
    "IMPORTER",
    "/batches/prepare-receipt",
    {
      batchId,
      quantity_received: 19.7,
      shipment_arrival_details: "arrived",
      received_product_details: "ok",
      product_condition: "good",
    },
    `/batches/${batchId}/receipt`,
  );
  await step(
    "importer listing",
    "IMPORTER",
    "/batches/prepare-importer-listing",
    {
      batchId,
      destinationAddress: address("RETAILER"),
      quantity_shipped: 19.7,
      shipment_details: "van",
      product_condition: "good",
      packaging_condition: "sealed_intact",
    },
    `/batches/${batchId}/importer-outgoing`,
  );
  await leg("oil", "RETAILER");
  await step(
    "retailer receipt",
    "RETAILER",
    "/batches/prepare-receipt",
    {
      batchId,
      quantity_received: 19.6,
      final_receipt_details: "on the shelf",
      product_condition: "good",
    },
    `/batches/${batchId}/receipt`,
  );

  const chain = await api("GET", `/batches/${batchId}/chain`);
  check(
    "batch ends at the retailer",
    chain.body.stage === "Retailer" &&
      chain.body.custodian.toLowerCase() === address("RETAILER").toLowerCase(),
    JSON.stringify(chain.body),
  );
  const verify = await api("GET", `/batches/${batchId}/verify`);
  const statuses = (verify.body.events ?? []).map((e) => e.integrity.status);
  check(
    "every one of the 20 events verifies against the chain",
    verify.body.integrityStatus === "verified" &&
      statuses.length === 20 &&
      statuses.every((s) => s === "verified"),
    `${verify.body.integrityStatus}: ${statuses.join(",")}`,
  );
  const farmEvent = (verify.body.events ?? []).find(
    (e) => e.detailsType === "farm",
  );
  check(
    "the farm record's attached file verifies",
    farmEvent?.attachments?.length === 1 &&
      farmEvent.attachments[0].sha256 === attachment.sha256 &&
      farmEvent.attachments[0].status === "verified",
    JSON.stringify(farmEvent?.attachments),
  );
}

async function reservationRules(batchId, jobId, pickup) {
  console.log("\n# reservation");
  const unreserved = await call(
    "TRANSPORTER",
    "POST",
    "/batches/prepare-claim",
    {
      batchId,
      ...pickup,
    },
  );
  check(
    "claiming without a reservation is refused (409)",
    unreserved.status === 409 && /not reserved/.test(unreserved.body.error),
    JSON.stringify(unreserved.body),
  );

  const releasingAddress = await addTransporter("RELEASING_TRANSPORTER");
  await addTransporter("SECOND_TRANSPORTER");
  await addTransporter("THIRD_TRANSPORTER");

  const reserved = await reserve("RELEASING_TRANSPORTER", jobId);
  check(
    "reserving returns the job as reserved with reservedAt",
    reserved.status === 200 &&
      reserved.body.id === jobId &&
      reserved.body.status === "reserved" &&
      typeof reserved.body.reservedAt === "string",
    JSON.stringify(reserved.body),
  );
  check(
    "the reserved job leaves the open board and shows under mine=true",
    !(await openJobs()).some((j) => j.id === jobId) &&
      (await ownJobs("RELEASING_TRANSPORTER")).find((j) => j.id === jobId)
        ?.status === "reserved",
  );
  const chain = await api("GET", `/batches/${batchId}/chain`);
  check(
    "chain state is Reserved with the transporter as reservedBy",
    chain.body.status === "Reserved" &&
      chain.body.reservedBy.toLowerCase() === releasingAddress.toLowerCase(),
    JSON.stringify(chain.body),
  );
  check(
    "the farmer still sees it under listedByMe",
    ids(await call("FARMER", "GET", "/me/batches"), "listedByMe").includes(
      batchId,
    ),
  );
  const again = await call(
    "TRANSPORTER",
    "POST",
    `/transporter-jobs/${jobId}/prepare-reserve`,
  );
  check(
    "a reserved job cannot be reserved again (409)",
    again.status === 409 && again.body.error === "batch not listed for pickup",
    JSON.stringify(again.body),
  );

  const byTransporter = await release("RELEASING_TRANSPORTER", jobId);
  check(
    "the transporter can release its reservation",
    byTransporter.status === 200 &&
      byTransporter.body.status === "available" &&
      byTransporter.body.reservedAt === null &&
      (await openJobs()).some((j) => j.id === jobId),
    JSON.stringify(byTransporter.body),
  );
  const blocked = await call(
    "RELEASING_TRANSPORTER",
    "POST",
    `/transporter-jobs/${jobId}/prepare-reserve`,
  );
  check(
    "a transporter who released the batch cannot reserve it again (409)",
    blocked.status === 409 && blocked.body.code === "RESERVATION_BLOCKED",
    JSON.stringify(blocked.body),
  );
  const boardJob = async (role) =>
    (await call(role, "GET", "/transporter-jobs")).body.jobs.find(
      (j) => j.id === jobId,
    );
  check(
    "the job board marks the job as blocked for that transporter only",
    (await boardJob("RELEASING_TRANSPORTER")).reservationBlocked === true &&
      (await boardJob("TRANSPORTER")).reservationBlocked === false,
  );

  await reserve("SECOND_TRANSPORTER", jobId);
  const byFarmer = await release("FARMER", jobId);
  check(
    "the facility that listed the batch can release it too",
    byFarmer.status === 200 && byFarmer.body.status === "available",
    JSON.stringify(byFarmer.body),
  );

  await reserve("THIRD_TRANSPORTER", jobId);
  const byBatch = await releaseByBatch("FARMER", byFarmer.body.batchId);
  check(
    "the facility can release it by batch id",
    byBatch.status === 200 &&
      byBatch.body.id === jobId &&
      byBatch.body.status === "available",
    JSON.stringify(byBatch.body),
  );

  await reserve("TRANSPORTER", jobId);
  const byMill = await call(
    "MILL",
    "POST",
    `/transporter-jobs/${jobId}/prepare-release`,
  );
  check(
    "another participant cannot release it (403)",
    byMill.status === 403,
    JSON.stringify(byMill.body),
  );
}

async function journeyHistory(batchId) {
  const history = await api("GET", `/batches/${batchId}/history`);
  const events = history.body.events ?? [];
  const names = history.body.participants ?? {};
  const expected = 20 + (reservationEvents[batchId] ?? 0);

  check(
    `history holds this batch's ${expected} events and nothing from other batches`,
    history.status === 200 &&
      events.length === expected &&
      events.every((e) => e.args.batchId !== undefined),
    `status ${history.status}, ${events.length} events`,
  );
  check(
    "events are in chain order",
    events.every(
      (e, i) => i === 0 || events[i - 1].blockNumber <= e.blockNumber,
    ),
  );

  const roles = [
    "FARMER",
    "TRANSPORTER",
    "MILL",
    "STORAGE",
    "EXPORTER",
    "IMPORTER",
    "RETAILER",
  ];
  const missing = roles.filter(
    (role) => !names[address(role).toLowerCase()]?.name,
  );
  check(
    "history names every facility on the journey, keyed by lower-case address",
    missing.length === 0,
    `no name for ${missing.join(", ")}`,
  );
  check(
    "the name map has no zero address and no non-wallet keys",
    Object.keys(names).every(
      (key) =>
        /^0x[0-9a-f]{40}$/.test(key) &&
        key !== "0x0000000000000000000000000000000000000000",
    ),
    Object.keys(names).join(", "),
  );
  check(
    "the map only holds public fields (name and location)",
    Object.values(names).every(
      (entry) => Object.keys(entry).sort().join() === "location,name",
    ),
  );
}

async function createdBatches(batchId) {
  const list = await call("FARMER", "GET", "/me/batches/created");
  const batches = list.body.batches ?? [];
  const main = batches.find((b) => b.batchId === batchId);

  check("the list answers 200", list.status === 200, JSON.stringify(list.body));
  check(
    "a batch that has travelled to the retailer is still in the farmer's list",
    main?.stage === "Retailer",
    JSON.stringify(main),
  );
  check(
    "each entry has its harvest date, creation block and ISO creation time",
    main?.harvestDate === "2026-10-01" &&
      Number.isInteger(main.createdBlock) &&
      !Number.isNaN(Date.parse(main.createdAt)),
    JSON.stringify(main),
  );
  check(
    "the list is sorted by creation block, newest first",
    batches.every(
      (b, i) => i === 0 || batches[i - 1].createdBlock >= b.createdBlock,
    ),
  );
  check(
    "only farmers can ask (mill 403), and a token is required (401)",
    (await call("MILL", "GET", "/me/batches/created")).status === 403 &&
      (await api("GET", "/me/batches/created")).status === 401,
  );
}

const batchId = newBatchId();

section("supply chain", async () => {
  const name = "harvest-certificate.pdf";
  const bytes = Buffer.from(`%PDF-1.4 harvest certificate for ${batchId}`);
  const uploaded = await uploadFile("FARMER", bytes, name);
  if (uploaded.status !== 201) {
    throw new Error(
      `upload: ${uploaded.status} ${JSON.stringify(uploaded.body)}`,
    );
  }
  await supplyChain(batchId, { name, sha256: uploaded.body.sha256 });
});
section("history and facility names", () => journeyHistory(batchId));
section("farmer's created batches", () => createdBatches(batchId));
