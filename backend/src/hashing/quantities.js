const TOLERANCE = 0.01;

const LISTINGS = {
  farm: { field: "quantity", leg: "Farm → Mill" },
  mill_outgoing: { field: "output_quantity", leg: "Mill → Storage" },
  storage_outgoing: { field: "quantity_released", leg: "Storage → Exporter" },
  exporter_outgoing: { field: "quantity_shipped", leg: "Exporter → Importer" },
  importer_outgoing: { field: "quantity_shipped", leg: "Importer → Retailer" },
};

const STEPS = {
  transporter_olive_pickup: { slot: "pickedUp", field: "quantity_picked_up" },
  transporter_oil_pickup: { slot: "pickedUp", field: "quantity_picked_up" },
  transporter_olive_delivery: {
    slot: "delivered",
    field: "quantity_delivered",
  },
  transporter_oil_delivery: { slot: "delivered", field: "quantity_delivered" },
  mill_intake: { slot: "received", field: "quantity_received" },
  storage_intake: { slot: "received", field: "quantity_received" },
  exporter_intake: { slot: "received", field: "quantity_received" },
  importer_intake: { slot: "received", field: "quantity_received" },
  retailer_intake: { slot: "received", field: "quantity_received" },
};

// Reads a quantity field from an event's details as a two-decimal value.
function readQuantity(event, field) {
  const raw = event.details?.[field];
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (text === "") return null;
  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  return {
    detailsType: event.detailsType,
    field,
    value: value.toFixed(2),
    amount: Math.round(value * 100),
    txHash: event.txHash,
  };
}

// Keeps the events found in the chain history and sorts them in chain order.
function inChainOrder(events, history) {
  const position = new Map();
  history.forEach((entry, index) => {
    const key = entry.txHash.toLowerCase();
    if (!position.has(key)) position.set(key, index);
  });
  return events
    .filter((event) => position.has(event.txHash.toLowerCase()))
    .sort(
      (a, b) =>
        position.get(a.txHash.toLowerCase()) -
        position.get(b.txHash.toLowerCase()),
    );
}

// Groups events into legs from a listing through pickup, delivery and receipt.
function splitIntoLegs(events) {
  const legs = [];
  let current = null;
  for (const event of events) {
    const listing = LISTINGS[event.detailsType];
    if (listing) {
      current = {
        leg: listing.leg,
        listed: readQuantity(event, listing.field),
      };
      legs.push(current);
      continue;
    }
    const step = STEPS[event.detailsType];
    if (!step || !current || current[step.slot] !== undefined) continue;
    current[step.slot] = readQuantity(event, step.field);
    if (step.slot === "received") current = null;
  }
  return legs;
}

// Drops the internal amount from a quantity reference.
const strip = ({ amount: _amount, ...reference }) => reference;

// Builds a quantity mismatch warning.
const warning = (leg, check, earlier, later) => ({
  type: "quantity_mismatch",
  leg,
  check,
  earlier: strip(earlier),
  later: strip(later),
});

// Tells whether the later quantity is above the earlier one.
const exceeds = (earlier, later) => later.amount > earlier.amount;

// Tells whether the later quantity differs from the earlier one beyond the tolerance.
const differs = (earlier, later) =>
  Math.abs(later.amount - earlier.amount) > earlier.amount * TOLERANCE;

const exceedsOrDiffers = (earlier, later) =>
  exceeds(earlier, later) || differs(earlier, later);

const CHECKS = [
  ["picked_up_vs_listed", "listed", "pickedUp", exceedsOrDiffers],
  ["delivered_vs_picked_up", "pickedUp", "delivered", differs],
  ["received_vs_delivered", "delivered", "received", differs],
];

// Returns warnings where quantities do not add up along each leg.
export function checkQuantities(events, history) {
  const warnings = [];
  for (const leg of splitIntoLegs(inChainOrder(events, history))) {
    for (const [check, from, to, fails] of CHECKS) {
      const earlier = leg[from];
      const later = leg[to];
      if (earlier && later && fails(earlier, later)) {
        warnings.push(warning(leg.leg, check, earlier, later));
      }
    }
  }
  return warnings;
}

// Returns the warnings a new record would add to its leg, before it is on chain.
export function checkNewQuantity(events, history, detailsType, details) {
  const pending = { txHash: "", detailsType, details };
  const ordered = [...inChainOrder(events, history), pending];
  const warnings = [];
  for (const leg of splitIntoLegs(ordered)) {
    for (const [check, from, to, fails] of CHECKS) {
      const earlier = leg[from];
      const later = leg[to];
      if (earlier && later && later.txHash === "" && fails(earlier, later)) {
        warnings.push(warning(leg.leg, check, earlier, later));
      }
    }
  }
  return warnings;
}
