// Contract events, with the args that name who acted and who receives next.
export const EVENTS = {
  BatchCreated: {
    title: "Batch created",
    actor: "farmer",
    target: "destinationAddress",
  },
  BatchListed: {
    title: "Listed for pickup",
    actor: "custodian",
    target: "destinationAddress",
  },
  BatchReserved: { title: "Reserved by transporter", actor: "transporter" },
  ReservationReleased: { title: "Reservation released", actor: "releasedBy" },
  BatchClaimed: { title: "Picked up by transporter", actor: "transporter" },
  HandoverInitiated: {
    title: "Delivered, waiting for confirmation",
    actor: "currentCustodian",
    target: "targetAddress",
  },
  ReceiptConfirmed: { title: "Receipt confirmed", actor: "newCustodian" },
};

export const eventTitle = (name) => (EVENTS[name] ? EVENTS[name].title : name);
