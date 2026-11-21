import { TEXT } from "./strings";

const enc = encodeURIComponent;

// The farmer or a facility releasing a reservation on a batch it listed. One
// useTxFlow key per role, like the other facility actions.
export const listerReleaseKey = (role) => `${role}-release`;
export const listerReleasePath = (role, id) =>
  `/${role}/batches/${enc(id)}/release`;

export const listerPendingKind = (role) => ({
  key: listerReleaseKey(role),
  text: TEXT.pending,
  path: (id) => listerReleasePath(role, id),
});
