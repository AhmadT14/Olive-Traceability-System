export const ROLE_LABELS = {
  admin: "Admin",
  farmer: "Farmer",
  transporter: "Transporter",
  mill: "Olive mill",
  storage: "Storage",
  exporter: "Exporter",
  importer: "Importer",
  retailer: "Retailer",
};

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
// count shown next to the link (features/shell/useNavCounts).
const facility = (role, extra = []) => [
  { path: `/${role}`, label: "Overview" },
  { path: `/${role}/inbox`, label: "Inbox", badge: "inbox" },
  ...extra,
];

export const ROLE_NAV = {
  admin: [
    { path: "/admin", label: "Overview" },
    { path: "/admin/batches", label: "Batches" },
    { path: "/admin/delays", label: "Delivery delays" },
    { path: "/admin/participants", label: "Participants" },
    {
      path: "/admin/applications",
      label: "Applications",
      badge: "applications",
    },
    { path: "/admin/participants/new", label: "Register participant" },
    { path: "/admin/participants/revoke", label: "Revoke a role" },
    { path: "/admin/role-history", label: "Role change history" },
  ],
  farmer: [
    { path: "/farmer", label: "Overview" },
    { path: "/farmer/batches/new", label: "Create batch" },
  ],
  transporter: [
    { path: "/transporter", label: "Overview" },
    { path: "/transporter/jobs", label: "Job board" },
    { path: "/transporter/active", label: "My active jobs" },
  ],
  mill: facility("mill"),
  storage: facility("storage"),
  exporter: facility("exporter"),
  importer: facility("importer"),
  retailer: facility("retailer", [
    { path: "/retailer/inventory", label: "Inventory" },
  ]),
};

export const ROLE_HOME = Object.fromEntries(
  Object.entries(ROLE_NAV).map(([role, links]) => [role, links[0].path]),
);

// The "General" links under the role's own ones. The admin holds no batches,
// so it has no history.
export const sharedNav = (role) => [
  { path: "/batches", label: "Find a batch" },
  ...(role === "admin" ? [] : [{ path: `/${role}/history`, label: "History" }]),
  { path: "/pending", label: "Waiting to save", badge: "pending" },
  { path: "/settings", label: "Settings" },
];
