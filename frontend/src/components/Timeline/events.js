import { t } from "../../i18n";

const event = (name, actor, target) => ({
  actor,
  ...(target && { target }),
  get title() {
    return t(`timelineEvents.${name}`);
  },
});

// Contract events, with the args that name who acted and who receives next.
export const EVENTS = {
  BatchCreated: event("BatchCreated", "farmer", "destinationAddress"),
  BatchListed: event("BatchListed", "custodian", "destinationAddress"),
  BatchReserved: event("BatchReserved", "transporter"),
  ReservationReleased: event("ReservationReleased", "releasedBy"),
  BatchClaimed: event("BatchClaimed", "transporter"),
  HandoverInitiated: event(
    "HandoverInitiated",
    "currentCustodian",
    "targetAddress",
  ),
  ReceiptConfirmed: event("ReceiptConfirmed", "newCustodian"),
};

export const eventTitle = (name) => (EVENTS[name] ? EVENTS[name].title : name);
