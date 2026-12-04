// Every text shown on the settings page. Kept here so an Arabic copy can be
// added later without touching the components.

export const TEXT = {
  general: "General",
  title: "Settings",
  loading: "Loading your profile",
  noProfile:
    "This wallet has no profile yet. Ask the admin to register it, then come back here.",
  adminNoProfile:
    "The admin wallet has no participant profile, so there is nothing to edit here.",

  account: {
    title: "Your account",
    wallet: "Wallet",
    roles: "Roles",
    noRoles: "None",
  },

  availability: {
    title: "Availability",
    makeUnavailable: "Mark me as unavailable",
    makeAvailable: "Mark me as available",
    working: "Saving",
    transporter:
      "While you are unavailable you cannot claim new jobs. You can still see the job board and finish the jobs you already have.",
    facility:
      "While you are unavailable you are left out of destination lists, so nobody can send you a new batch. Batches already on the way to you still arrive, and you can confirm them.",
  },

  licence: {
    title: "Licence certificate",
    intro: "The admin can see this file. A new PDF replaces the current one.",
    current: "Current file",
    none: "No file yet",
    label: "New licence certificate",
    save: "Save licence",
    saving: "Saving",
    saved: "Your licence certificate is saved.",
  },

  profile: {
    title: "Profile",
    nameHint: "Shown to other participants and on the public batch page.",
    locationHint: "Town or city, also shown on the public batch page.",
    details: "Business details",
    note: "Every field is required. Only you and the admin can see the contact details.",
    save: "Save changes",
    saving: "Saving",
    saved: "Your profile is saved.",
    nothing: "Nothing changed.",
  },
};
