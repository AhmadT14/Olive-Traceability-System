import { t } from "../../i18n";

const query = (address) => `?address=${encodeURIComponent(address)}`;

export const reviewPath = (id) => `/admin/applications/${id}`;
export const participantPath = (address) =>
  `/admin/participants/${encodeURIComponent(address)}`;
export const registerPath = (address) =>
  `/admin/participants/new${query(address)}`;
export const revokePath = (address) =>
  `/admin/participants/revoke${query(address)}`;
export const roleHistoryPath = (address) =>
  `/admin/role-history${query(address)}`;

// useTxFlow keys.
export const REGISTER_KEY = "admin-register";
export const REVOKE_KEY = "admin-revoke";
export const APPROVE_KEY = "admin-approve";
export const ADMINS_KEY = "admin-admins";

// For PendingNotice. These payloads have no batch, so each entry finds its
// page from the payload itself.
export const ADMIN_PENDING = [
  {
    key: REGISTER_KEY,
    text: () => t("admin.register.pending"),
    path: () => "/admin/participants/new",
  },
  {
    key: REVOKE_KEY,
    text: () => t("admin.revoke.pending"),
    path: (id, payload) => revokePath(payload.address),
  },
  {
    key: APPROVE_KEY,
    text: (id, payload) =>
      t("applications.review.pending", { name: payload.name }),
    path: (id, payload) => reviewPath(payload.id),
  },
];
