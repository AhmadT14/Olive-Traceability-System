// Texts for the signup on /no-role, and for the admin's applications pages.

export const TEXT = {
  noRole: {
    title: "No role for this wallet",
    intro:
      "This wallet is not registered yet. Apply for a role below. The ministry reviews your application and gives the role to this wallet.",
    loading: "Loading your application",
    signOut: "Sign out",
  },

  apply: {
    title: "Apply for a role",
    againTitle: "Apply again",
    role: "Role *",
    choose: "Choose a role",
    pickRole: "Pick a role.",
    profile: "Your details",
    name: "Name *",
    nameHint:
      "Your farm, company or facility name. Shown to other participants and on the public batch page.",
    location: "Location *",
    locationHint: "Town or city, also shown on the public batch page.",
    contactPhone: "Phone *",
    email: "Email *",
    postal: "Postal address *",
    contactHint: "Only you and the ministry can see these.",
    details: "Role details",
    licence: "Licence certificate *",
    needLicence: "Attach your licence certificate as a PDF.",
    allRequired: "Every field is required.",
    submit: "Send application",
    sending: "Sending",
  },

  status: {
    role: "Role",
    sent: "Sent on",
    reviewed: "Reviewed on",
    licence: "Licence certificate",
    pendingTitle: "Application sent",
    pending: (role) =>
      `Your application for the ${role} role is waiting for the ministry. Check back later.`,
    refresh: "Check again",
    approvedTitle: "Application approved",
    approved: (role) => `The ministry gave this wallet the ${role} role.`,
    start: "Start",
    starting: "Opening",
    approvedButNoRole:
      "Still on this page after pressing Start? The role may have been removed since.",
    applyAgain: "Apply again",
    rejectedTitle: "Application rejected",
    rejected: (role) =>
      `The ministry rejected your application for the ${role} role.`,
    reason: "Reason",
  },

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
    columns: {
      name: "Name",
      role: "Role",
      wallet: "Wallet",
      sent: "Sent on",
      status: "Status",
      actions: "Actions",
    },
    statuses: {
      pending: "Waiting",
      approved: "Approved",
      rejected: "Rejected",
    },
  },

  review: {
    title: "Review application",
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
    details: "Role details",
    none: "Not given",
    reviewedBy: "Reviewed by",
    reason: "Reason",
    approve: "Approve and give the role",
    working: "Working",
    rejectTitle: "Reject",
    rejectReason: "Reason *",
    rejectHint:
      "The applicant sees this reason. Up to 1000 characters.",
    needReason: "Enter a reason.",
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
