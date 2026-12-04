// Every text shown on the transporter pages. Kept here so an Arabic copy can
// be added later without touching the components.

export const TEXT = {
  product: { olive: "Olives", oil: "Olive oil" },
  unknownFacility: "Unknown facility",
  role: "Transporter",
  refresh: "Refresh",

  job: {
    title: "The job",
    product: "Product",
    from: "Pick up from",
    to: "Deliver to",
    listed: "Listed",
    senderNotes: "What the sender recorded",
    noSenderNotes: "The sender recorded no outgoing details.",
  },

  status: {
    available: "Open",
    reserved: "Reserved",
    claimed: "Picked up",
    handover_pending: "Waiting for receipt",
    completed: "Delivered",
  },

  pending: {
    reserve: (batchId) =>
      `Your reservation of batch ${batchId} is on chain, but it was not saved yet.`,
    release: (batchId) =>
      `Your release of batch ${batchId} is on chain, but it was not saved yet.`,
    claim: (batchId) =>
      `Your pickup of batch ${batchId} is on chain, but its details were not saved yet.`,
    handover: (batchId) =>
      `Your delivery of batch ${batchId} is on chain, but its details were not saved yet.`,
  },

  board: {
    title: "Job board",
    intro:
      "Batches waiting for a transporter. Reserve a job before you drive to pick it up. The first transporter to reserve it gets it.",
    loading: "Loading jobs",
    empty: "No jobs are waiting for pickup right now.",
    reserve: "Reserve this job",
    open: "Open jobs",
    unavailable:
      "You are marked as unavailable, so you cannot reserve jobs. Mark yourself available in Settings first.",
    toSettings: "Open Settings",
  },

  reserve: {
    title: (batchId) => `Reserve batch ${batchId}`,
    intro:
      "Reserving keeps this job for you for 48 hours, so no other transporter takes it. Sign the reservation in your wallet, then drive to the pickup. You record the pickup when you are there. After 48 hours the job goes back on the board.",
    loading: "Loading the job",
    gone: "This job is not on the board any more. Another transporter may have reserved it.",
    backToBoard: "Back to the job board",
    note: "After 48 hours the job goes back on the board.",
    submit: "Reserve",
    working: "Working",
  },

  reserved: {
    title: "Job reserved",
    intro: (batchId) =>
      `Batch ${batchId} is reserved for you. Record the pickup when you collect it.`,
    pickUpFrom: "Pick it up from",
    pickUpBefore: "Pick it up before",
    pickUpNow: "Record the pickup",
    myJobs: "My active jobs",
    board: "Back to the job board",
  },

  claim: {
    title: (batchId) => `Pick up batch ${batchId}`,
    intro:
      "Record the pickup, then sign the claim in your wallet. Quantities are in kilograms for olives and litres for oil.",
    loading: "Loading the job",
    gone: "This batch is not reserved for you. Reserve it on the job board first, or check My jobs if you already picked it up.",
    expired:
      "Your reservation ran out after 48 hours, so you cannot pick this batch up with it. If the job is still on the board, reserve it again.",
    backToBoard: "Back to the job board",
    record: "Pickup record",
    submit: "Claim and pick up",
    working: "Working",
  },

  claimed: {
    title: "Job claimed",
    intro: (batchId) => `Batch ${batchId} is now in your care.`,
    deliverTo: "Deliver it to",
    deliverNow: "Deliver and hand over",
    myJobs: "My active jobs",
    board: "Back to the job board",
  },

  deliver: {
    title: (batchId) => `Deliver batch ${batchId}`,
    intro:
      "Record the delivery, then sign the handover in your wallet. The receiver confirms it afterwards.",
    loading: "Loading the job",
    destination: "Hand over to",
    destinationHint: "Set when the batch was listed. It cannot be changed.",
    notMine: "This batch is not one of your active jobs.",
    alreadyHanded: (name) =>
      `You already handed this batch over. It is waiting for ${name} to confirm receipt.`,
    myJobs: "Back to my active jobs",
    record: "Delivery record",
    submit: "Hand over",
    working: "Working",
  },

  delivered: {
    title: "Handed over",
    intro: (batchId) =>
      `Batch ${batchId} is waiting for the receiver to confirm receipt.`,
    receiver: "Receiver",
    openBatch: "Open the batch page",
    myJobs: "My active jobs",
    board: "Job board",
  },

  myJobs: {
    title: "My jobs",
    active: "Active jobs",
    activeEmpty: "You have no active jobs. Reserve one from the job board.",
    completed: "Completed jobs",
    completedEmpty: "No completed jobs yet.",
    loading: "Loading your jobs",
    reserve: "Reserve",
    deliver: "Deliver",
    pickUp: "Record pickup",
    release: "Release",
    until: (time) => `Pick up before ${time}`,
    expired: "Reservation ran out",
    reserveAgain: "Reserve again on the job board",
    backToMyJobs: "Back to my jobs",
    waitingReceiver: "The receiver confirms next",
    columns: {
      batchId: "Batch ID",
      product: "Product",
      from: "From",
      to: "To",
      status: "Status",
      listed: "Listed on",
    },
  },
};
