// `warnings` of GET /batches/:id/verify, with the rules of the backend's
// hashing/quantities.js. `events` are the saved records in chain order.

const TOLERANCE = 0.01;

const LISTINGS = {
  farm: ["quantity", "Farm → Mill"],
  mill_outgoing: ["output_quantity", "Mill → Storage"],
  storage_outgoing: ["quantity_released", "Storage → Exporter"],
  exporter_outgoing: ["quantity_shipped", "Exporter → Importer"],
  importer_outgoing: ["quantity_shipped", "Importer → Retailer"],
};

function stepOf(type) {
  if (/^transporter_.*_pickup$/.test(type)) return "quantity_picked_up";
  if (/^transporter_.*_delivery$/.test(type)) return "quantity_delivered";
  if (/_intake$/.test(type)) return "quantity_received";
  return null;
}

function read(event, field) {
  const text = String(event.details[field] ?? "").trim();
  if (text === "" || !Number.isFinite(Number(text))) return null;
  return {
    detailsType: event.detailsType,
    field,
    value: Number(text).toFixed(2),
    txHash: event.txHash,
  };
}

const exceeds = (a, b) => b > a;
const differs = (a, b) => Math.abs(b - a) > a * TOLERANCE;

const CHECKS = [
  ["picked_up_vs_listed", "listed", "quantity_picked_up", exceeds],
  [
    "delivered_vs_picked_up",
    "quantity_picked_up",
    "quantity_delivered",
    differs,
  ],
  [
    "received_vs_delivered",
    "quantity_delivered",
    "quantity_received",
    differs,
  ],
];

export function quantityWarnings(events) {
  const legs = [];
  let current = null;
  for (const event of events) {
    const listing = LISTINGS[event.detailsType];
    if (listing) {
      current = { leg: listing[1], listed: read(event, listing[0]) };
      legs.push(current);
      continue;
    }
    const step = stepOf(event.detailsType);
    if (!step || !current || current[step] !== undefined) continue;
    current[step] = read(event, step);
    if (step === "quantity_received") current = null;
  }

  const cents = (ref) => Math.round(Number(ref.value) * 100);
  return legs.flatMap((leg) =>
    CHECKS.filter(
      ([, from, to, fails]) =>
        leg[from] && leg[to] && fails(cents(leg[from]), cents(leg[to])),
    ).map(([check, from, to]) => ({
      type: "quantity_mismatch",
      leg: leg.leg,
      check,
      earlier: leg[from],
      later: leg[to],
    })),
  );
}
