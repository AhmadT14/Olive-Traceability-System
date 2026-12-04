// Every text shown on the farmer pages. Kept here so an Arabic copy can be
// added later without touching the components.

export const TEXT = {
  role: "Farmer",

  overview: {
    title: "My batches",
    create: "+ Create batch",
    table: "Batches",
    all: "All",
    sort: "Sort by",
    total: "Batches created",
    waiting: "Waiting for pickup at your farm",
    onTheWay: "On the way to the mill",
    atMill: "Delivered to the mill",
    empty: "You have not created any batches yet.",
    columns: {
      batchId: "Batch ID",
      harvest: "Harvest date",
      stage: "Stage",
      status: "Status",
      heldBy: "Held by",
      quantity: "Quantity (kg)",
    },
    sorts: {
      newest: "Newest first",
      oldest: "Oldest first",
      harvestNewest: "Harvest date, newest first",
      harvestOldest: "Harvest date, oldest first",
      quantityHighest: "Quantity, highest first",
      quantityLowest: "Quantity, lowest first",
    },
    noMatch: "No batches match this filter.",
  },

  create: {
    title: "Create a batch",
    record: "Harvest record",
    pending: (batchId) =>
      `Batch ${batchId} is on chain, but its details were not saved yet.`,
    intro: "Fields marked * are required. Quantities are in kilograms.",
    batchId: "Batch ID",
    batchIdHint:
      "Made automatically from the farm location and the harvest year.",
    mill: "Destination mill",
    noMills: "No mills found",
    noMillsHint:
      "No mill is registered and available right now, so a batch cannot be created yet. Try again later or contact the ministry.",
    millsFailed: "Could not load the mills",
    loadingMills: "Loading mills",
    checking: "Checking the batch ID",
    idFailed: "Could not find a free batch ID. Try again.",
    submit: "Create batch",
    working: "Working",
  },

  done: {
    title: "Batch created",
    intro:
      "The batch is on the blockchain and is now waiting for a transporter.",
    batchId: "Batch ID",
    openBatch: "Open the batch page",
    publicLink: "Public page for consumers",
    another: "Create another batch",
    overview: "Back to my batches",
  },
};
