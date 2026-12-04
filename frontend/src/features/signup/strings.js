// Texts of the admin's applications pages. The applicant's own page (/no-role)
// has its texts in i18n/locales.

export const TEXT = {
  admin: {
    title: "Applications",
    intro:
      "Wallets that asked to join. Approving gives the wallet its role on the blockchain and saves its details. You sign the transaction in MetaMask.",
    filter: "Show",
    filters: {
      pending: "Waiting for review",
      approved: "Approved",
      rejected: "Rejected",
      "": "All",
    },
    refresh: "Refresh",
    loading: "Loading applications",
    empty: "No applications here.",
    review: "Review",
    open: "Open",
    columns: {
      name: "Name",
      role: "Role",
      wallet: "Wallet",
      sent: "Sent on",
      status: "Status",
    },
    statuses: {
      pending: "Waiting",
      approved: "Approved",
      rejected: "Rejected",
    },
  },

  review: {
    title: "Review application",
    applicant: "Applicant",
    decision: "Decision",
    loading: "Loading the application",
    notFound: "This application was not found.",
    back: "Back to applications",
    wallet: "Wallet",
    role: "Role",
    sent: "Sent on",
    status: "Status",
    name: "Name",
    location: "Location",
    contactPhone: "Phone",
    email: "Email",
    postal: "Postal address",
    licence: "Licence certificate",
    none: "Not given",
    reviewedBy: "Reviewed by",
    reason: "Reason",
    approve: "Approve and give the role",
    working: "Working",
    rejectReason: "Reason for rejecting",
    rejectHint:
      "Only needed to reject. The applicant sees it. Up to 1000 characters.",
    needReason: "Enter a reason first.",
    reject: "Reject application",
    rejecting: "Rejecting",
    approvedTitle: "Application approved",
    approvedDone: (name, role) =>
      `${name} now has the ${role} role on the blockchain, and the details are saved. They see the new role the next time they open the app.`,
    rejectedTitle: "Application rejected",
    rejectedDone: (name) => `${name} can see the reason and apply again.`,
    pending: (name) =>
      `The approval of ${name} is on chain, but it was not saved yet.`,
  },
};
