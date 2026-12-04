// Texts of the batch pages every role shares: Find a batch, the batch page,
// History and Waiting to save.

export const TEXT = {
  general: "General",
  refresh: "Refresh",

  find: {
    title: "Find a batch",
    intro:
      "Search every batch, then open its status, integrity check and timeline.",
    table: "Batches",
    search: "Search",
    searchHint: "Batch ID, olive variety or farm name",
    stage: "Stage",
    anyStage: "Any stage",
    harvestFrom: "Harvest date from",
    harvestTo: "Harvest date to",
    badRange: "The start date is after the end date.",
    clear: "Clear filters",
    loading: "Loading batches",
    empty: "No batches yet.",
    noMatch: "No batch matches these filters.",
    exact: (id) =>
      `A batch whose farm record was never saved is not in this list. You can still open ${id} by its exact ID.`,
    openExact: "Open this ID",
    open: "Open",
  },

  integrity: {
    all: "All",
    checking: "Checking",
    statuses: {
      verified: "Verified",
      mismatch: "Do not match",
      incomplete: "Partly verified",
    },
  },

  columns: {
    batch: "Batch ID",
    farm: "Farm",
    harvest: "Harvest",
    quantity: "Qty (kg)",
    stage: "Stage",
    status: "Status",
    integrity: "Integrity",
    step: "Your step",
    date: "Date",
    now: "Where it is now",
  },

  detail: {
    loading: "Reading the batch from the chain",
    statusNow: "Status now",
    status: "Status",
    product: "Product",
    stage: "Stage",
    heldBy: "Held by",
    goingTo: "Going to",
    waitingFor: "Waiting for",
    olives: "Olives",
    oil: "Olive oil",
    publicPage: "Open the public page",
    back: "Find another batch",
    timeline: "Timeline",
    checking: "Checking the records against the blockchain",
    noEvents: "No events for this batch yet.",
    delays: "Transport delays",
    files: "Attached files",
    integrity: {
      verified:
        "Verified: every saved record matches its fingerprint on the blockchain.",
      mismatch: (steps) =>
        `Records do not match the blockchain. Changed after it was registered: ${steps}.`,
      incomplete:
        "Partly verified: some steps have no saved details, so they could not be checked.",
    },
    delayColumns: {
      leg: "Delivered to",
      reason: "Reason",
      where: "Where",
      delay: "Delay",
    },
    fileColumns: {
      file: "File",
      step: "Recorded with",
      sha: "Fingerprint",
      result: "Result",
    },
  },

  history: {
    title: "History",
    intro: {
      farmer: "Every batch you created, wherever it is now.",
      transporter: "Every batch you carried and handed over.",
      facility: "Every batch you received, including the ones you sent on.",
    },
    table: "Past batches",
    search: "Batch ID, farm or olive variety",
    loading: "Loading your history",
    empty: "Nothing here yet.",
    noMatch: "No batch matches this search.",
    unknown: "Not known",
    steps: {
      farmer: "Created the batch",
      transporter: (name) => `Delivered it to ${name}`,
      facility: (quantity) =>
        quantity ? `Received ${quantity}` : "Confirmed receipt",
    },
  },

  pending: {
    title: "Waiting to save",
    intro:
      "Steps that are already on the blockchain but whose details did not reach the database. Retrying saves the details. You will not be asked to sign again.",
    empty: "Nothing is waiting. Every step you signed in this browser is saved.",
    note: "The server also saves the details of a batch step by itself, usually within a minute, so a step here may already be saved when you open it.",
  },
};
