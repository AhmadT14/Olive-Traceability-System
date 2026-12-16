import { t } from "../i18n";
// Role names in the page's language, read when shown. "admin" -> "Admin".
export const ROLE_LABELS = Object.defineProperties(
  {},
  Object.fromEntries(
    [
      "admin",
      "farmer",
      "transporter",
      "mill",
      "storage",
      "exporter",
      "importer",
      "retailer",
    ].map((role) => [
      role,
      { enumerable: true, get: () => t(`roleNames.${role}`) },
    ]),
  ),
);

// Registry role names as the API takes them (admin role routes, roles lookup).
export const PARTICIPANT_ROLES = [
  "FARMER",
  "TRANSPORTER",
  "MILL",
  "STORAGE",
  "EXPORTER",
  "IMPORTER",
  "RETAILER",
];

// "MILL" -> "Olive mill".
export const roleLabel = (role) =>
  ROLE_LABELS[String(role).toLowerCase()] || role;

// Sidebar links per role. The first link is the role's home. `badge` names a
// count shown next to the link (features/shell/useNavCounts). The label is
// read when shown, so it follows the language.
const link = (path, key, extra = {}) => ({
  path,
  ...extra,
  get label() {
    return t(`nav.${key}`);
  },
});

const facility = (role, extra = []) => [
  link(`/${role}`, "overview"),
  link(`/${role}/inbox`, "inbox", { badge: "inbox" }),
  ...extra,
];

export const ROLE_NAV = {
  admin: [
    link("/admin", "overview"),
    link("/admin/batches", "batches"),
    link("/admin/delays", "delays"),
    link("/admin/participants", "participants"),
    link("/admin/applications", "applications", { badge: "applications" }),
    link("/admin/participants/new", "register"),
    link("/admin/participants/revoke", "revoke"),
    link("/admin/role-history", "roleHistory"),
    link("/admin/admins", "admins"),
  ],
  farmer: [
    link("/farmer", "overview"),
    link("/farmer/batches/new", "createBatch"),
  ],
  transporter: [
    link("/transporter", "overview"),
    link("/transporter/jobs", "jobBoard"),
    link("/transporter/active", "activeJobs"),
  ],
  mill: facility("mill"),
  storage: facility("storage"),
  exporter: facility("exporter"),
  importer: facility("importer"),
  retailer: facility("retailer", [link("/retailer/inventory", "inventory")]),
};

export const ROLE_HOME = Object.fromEntries(
  Object.entries(ROLE_NAV).map(([role, links]) => [role, links[0].path]),
);

// The "General" links under the role's own ones. The admin holds no batches,
// so it has no history. Settings is in the account menu.
export const sharedNav = (role) => [
  link("/batches", "findBatch"),
  ...(role === "admin" ? [] : [link(`/${role}/history`, "history")]),
  link("/pending", "waitingToSave", { badge: "pending" }),
];
