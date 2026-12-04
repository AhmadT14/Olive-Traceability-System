// Every text shown on the Overview pages. Kept here so an Arabic copy can be
// added later without touching the components.

export const TEXT = {
  loading: "Loading your numbers",
  refresh: "Refresh",
  noData: "Nothing to show yet.",
  batchUnit: { one: "batch", other: "batches" },
  jobUnit: { one: "job", other: "jobs" },
  stages: {
    Farm: "Farm",
    Mill: "Olive mill",
    Storage: "Storage",
    Exporter: "Exporter",
    Importer: "Importer",
    Retailer: "Retailer",
  },

  farmer: {
    perMonth: "Batches created per month",
    perStage: "Where your batches are now",
  },

  transporter: {
    title: "My jobs",
    open: "Open jobs you can reserve",
    reserved: "Reserved, not picked up yet",
    carrying: "Batches you are carrying",
    handedOver: "Handed over, waiting for receipt",
    completed: "Completed jobs",
    openByLeg: "Open jobs by route",
    completedByLeg: "Completed jobs by route",
    legs: {
      Farm: "Farm to mill",
      Mill: "Mill to storage",
      Storage: "Storage to exporter",
      Exporter: "Exporter to importer",
      Importer: "Importer to retailer",
    },
    board: "Open the job board",
    table: "Jobs",
    chips: {
      "": "All",
      open: "Open",
      mine: "Mine",
      completed: "Delivered",
    },
    none: "No jobs here.",
  },

  facility: {
    title: {
      mill: "My mill",
      storage: "My storage",
      exporter: "My exports",
      importer: "My imports",
    },
    shop: "My shop",
    table: "Batches",
    all: "All",
    awaitingChip: "Waiting for you",
    listedChip: "Listed",
    none: "No batches here.",
    awaiting: "Waiting for you to confirm",
    holding: {
      mill: "In your mill, not listed yet",
      storage: "In your storage, not listed yet",
      exporter: "With you, not shipped yet",
      importer: "With you, not shipped yet",
      retailer: "In stock",
    },
    listed: "Listed, waiting for a transporter",
    received: "Batches received in total",
    receivedPerMonth: "Batches received per month",
    quantityPerMonth: (unit) => `Quantity received per month (${unit})`,
    inbox: "Open the inbox",
    inventory: "Open your inventory",
  },

  admin: {
    title: "Overview",
    participants: "Participants",
    available: "Available",
    unavailable: "Marked unavailable",
    applications: "Applications waiting for review",
    noRole: "Without a role",
    perRole: "Participants per role",
    perStage: "Batches per stage",
    participantUnit: { one: "participant", other: "participants" },
    delaysByReason: "Delivery delays by reason",
    delayUnit: { one: "delay", other: "delays" },
    review: "Review applications",
    recent: "Recent applications",
    noApplications: "Nobody has applied yet.",
    openBatches: "Open batches",
    mismatch: (ids) =>
      ids.length === 1
        ? `Batch ${ids[0]} has records that do not match the blockchain.`
        : `${ids.length} batches have records that do not match the blockchain (${ids.join(", ")}).`,
  },
};
