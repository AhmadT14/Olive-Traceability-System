// Texts for releasing a job reservation, for the transporter who reserved it
// and for the farmer or facility that listed the batch.

export const TEXT = {
  title: (batchId) => `Release the reservation of batch ${batchId}`,
  loading: "Loading the reservation",
  reservedBy: "Reserved by",
  intro: {
    transporter:
      "Release the job if you will not pick it up. It goes back on the job board, and any transporter can reserve it. Sign the release in your wallet.",
    lister:
      "Release the reservation if this transporter will not come. The job goes back on the job board, and any transporter can reserve it. Sign the release in your wallet.",
  },
  notReserved: "This batch is not reserved, so there is nothing to release.",
  noJob:
    "The reservation is on the blockchain, but the job is not saved as reserved yet. Try again in a minute.",
  missing:
    "Releasing a reservation from here is not possible yet. Ask the transporter to release it from their job list.",
  submit: "Release reservation",
  link: "Release reservation",
  back: "Back to your batches",
  working: "Working",
  done: {
    title: "Reservation released",
    intro: (batchId) =>
      `Batch ${batchId} is back on the job board. Any transporter can reserve it.`,
  },
  pending: (batchId) =>
    `Your release of batch ${batchId} is on chain, but it was not saved yet.`,
};
