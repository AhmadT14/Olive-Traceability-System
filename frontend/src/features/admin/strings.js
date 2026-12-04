// Every text shown on the admin pages. Kept here so an Arabic copy can be
// added later without touching the components.

export const TEXT = {
  directory: {
    title: "Participants",
    intro:
      "Every wallet with a saved profile, and the roles it holds on the blockchain right now.",
    register: "Register participant",
    refresh: "Refresh",
    search: "Search",
    searchHint: "Name, location or wallet address",
    loading: "Loading participants",
    empty: "No participants yet.",
    noMatch: "No participant matches this search.",
    noName: "No name saved",
    noRoles: "No roles",
    available: "Available",
    unavailable: "Unavailable",
    addRole: "Add a role",
    history: "History",
    revoke: "Revoke a role",
    columns: {
      name: "Participant",
      location: "Location",
      roles: "Roles",
      licence: "Licence",
      availability: "Availability",
      actions: "Actions",
    },
  },

  form: {
    wallet: "Wallet address *",
    walletHint: "The participant's MetaMask address, starting with 0x.",
    badWallet: "Enter a wallet address: 0x followed by 40 letters or digits.",
    checking: "Reading the wallet's roles",
    known: "Registered as",
    unknown: "This wallet has no saved profile yet.",
    currentRoles: "Roles on the blockchain",
    noRoles: "None",
    role: "Role *",
    pickRole: "Pick a role.",
    choose: "Choose a role",
    walletFirst: "Enter a wallet address first to see its roles.",
    hasRole: "already has it",
    alreadyHas: "This wallet already has this role.",
    working: "Working",
    toParticipants: "Back to participants",
  },

  register: {
    title: "Register a participant",
    intro:
      "Gives a wallet a role on the blockchain and saves its profile. Every field is required. You sign the transaction in MetaMask.",
    profile: "Profile",
    name: "Name *",
    nameHint: "Shown to other participants and on the public batch page.",
    location: "Location *",
    locationHint: "Town or city, also shown on the public batch page.",
    contactPhone: "Phone *",
    email: "Email *",
    postal: "Postal address *",
    details: "Role details",
    detailsFirst: "Choose a role first to see its details.",
    contactHint: "Only you and the participant can see these.",
    submit: "Register",
    doneTitle: "Participant registered",
    done: (name, role) =>
      `${name} now has the ${role} role on the blockchain, and the profile is saved.`,
    signIn:
      "They can sign in with this wallet now. If they are already signed in, they see the new role the next time they open the app.",
    another: "Register another",
  },

  batches: {
    title: "All batches",
    intro:
      "Every batch whose farm record was saved, newest first, with where it is now.",
    search: "Search",
    searchHint: "Batch ID, olive variety or farm name",
    stage: "Stage",
    anyStage: "Any stage",
    harvestFrom: "Harvest date from",
    harvestTo: "Harvest date to",
    badRange: "The start date is after the end date.",
    clear: "Clear filters",
    refresh: "Refresh",
    loading: "Loading batches",
    empty: "No batches yet.",
    noMatch: "No batch matches these filters.",
    columns: {
      batch: "Batch ID",
      farm: "Farm",
      variety: "Olive variety",
      harvest: "Harvest date",
      quantity: "Quantity",
      stage: "Stage",
      status: "Status",
    },
  },

  history: {
    title: "Role history",
    intro:
      "Every role given or taken away on the blockchain, newest first, including changes made outside this app. Nobody can remove an entry.",
    loading: "Loading the role history",
    refresh: "Refresh",
    filter: "Participant",
    everyone: "Everyone",
    empty: "No role changes for this participant.",
    granted: "Given",
    revoked: "Taken away",
    you: "You",
    columns: {
      when: "When",
      change: "Change",
      role: "Role",
      participant: "Participant",
      by: "By",
      tx: "Transaction",
    },
  },

  delays: {
    title: "Transport delays",
    intro:
      "Delays that transporters recorded when they delivered a batch, such as checkpoints and closed roads.",
    loading: "Loading delays",
    refresh: "Refresh",
    deliveries: "Deliveries recorded",
    delayed: "Delayed deliveries",
    total: "Total delay",
    average: "Average delay",
    longest: "Longest delay",
    byReason: "Delays by reason",
    byTransporter: "Delay by transporter (minutes)",
    delayUnit: { one: "delay", other: "delays" },
    minuteUnit: { one: "minute", other: "minutes" },
    unknownTransporter: "Unknown transporter",
    notGiven: "Not given",
    listTitle: "Delayed deliveries",
    reason: "Reason",
    anyReason: "Any reason",
    minMinutes: "At least (minutes)",
    transporter: "Transporter",
    anyTransporter: "Any transporter",
    empty: "No delayed deliveries match.",
    columns: {
      batch: "Batch",
      transporter: "Transporter",
      delay: "Delay",
      reason: "Reason",
      location: "Where",
      recorded: "Recorded on",
    },
    minutes: (m) => {
      const n = Math.round(m);
      if (n < 60) return `${n} min`;
      const rest = n % 60;
      return rest ? `${Math.floor(n / 60)} h ${rest} min` : `${n / 60} h`;
    },
  },

  signOut: {
    button: "Sign out this wallet",
    confirm: (name) =>
      `Sign ${name} out on every device? They can sign in again with MetaMask.`,
    yes: "Yes, sign out",
    cancel: "Cancel",
    working: "Signing out",
    done: (name) => `${name} was signed out on every device.`,
    afterRevoke:
      "If they are signed in now, sign them out so the change takes effect at once.",
  },

  revoke: {
    title: "Revoke a role",
    intro:
      "Removes a role from a wallet on the blockchain. The profile stays, so you can register the role again later.",
    nothing: "This wallet has no roles to revoke.",
    submit: "Revoke role",
    confirmTitle: "Are you sure?",
    confirm: (name, role) =>
      `${name} will lose the ${role} role. They will not be able to record steps as ${role} anymore. Steps they already recorded stay on the blockchain.`,
    confirmYes: "Yes, revoke the role",
    cancel: "Cancel",
    doneTitle: "Role revoked",
    done: (name, role) => `${name} no longer has the ${role} role.`,
    another: "Revoke another",
  },
};
