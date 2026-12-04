// English texts. features/consumer/strings.ar.js has the Arabic copy with the
// same keys. `legs` is keyed by the `leg` value of GET /batches/:id/verify,
// `values` by its `check`: the labels of `earlier` and `later`.
export const QUANTITY_TEXT = {
  title: "Quantity differences",
  intro:
    "Some recorded quantities differ between two steps. This does not change the result of the blockchain check.",
  legs: {
    "Farm → Mill": "From the farm to the mill",
    "Mill → Storage": "From the mill to storage",
    "Storage → Exporter": "From storage to the exporter",
    "Exporter → Importer": "From the exporter to the importer",
    "Importer → Retailer": "From the importer to the retailer",
  },
  values: {
    picked_up_vs_listed: ["Listed", "Picked up"],
    delivered_vs_picked_up: ["Picked up", "Delivered"],
    received_vs_delivered: ["Delivered", "Received"],
  },
  less: "Less by",
  more: "More by",
};
