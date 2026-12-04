// Every text shown on the admin pages. Kept here so an Arabic copy can be
// added later without touching the components.

export const TEXT = {
  role: "Admin",

  directory: {
    title: "Participants",
    intro:
      "Every wallet with a saved profile, and the roles it holds on the blockchain right now.",
    register: "Register participant",
    refresh: "Refresh",
    table: "Directory",
    search: "Search name, location or wallet",
    loading: "Loading participants",
    empty: "No participants yet.",
    noMatch: "No participant matches this search.",
    noName: "No name saved",
    noRoles: "No roles",
    addRole: "Add a role",
    history: "Role history",
    revoke: (role) => `Revoke ${role}`,
    revokeAny: "Revoke a role",
    columns: {
      name: "Participant",
      location: "Location",
      roles: "Roles",
      licence: "Licence",
      availability: "Availability",
    },
  },

  participant: {
    back: "Back to participants",
    loading: "Loading the participant",
    notFound: "No participant with this wallet has a saved profile.",
    profile: "Profile",
    access: "Access",
    wallet: "Wallet",
    name: "Name",
    location: "Location",
    availability: "Availability",
    licence: "Licence certificate",
    none: "None",
    roles: "Roles on the blockchain",
    signOut:
      "Ends every open session of this wallet, for example on a lost phone.",
    steps: "Recorded steps",
    stepsLoading: "Checking the recorded steps",
    noSteps: "This wallet has not recorded any step yet.",
    noRecord: "No details saved",
    columns: {
      batch: "Batch ID",
      step: "Step",
      date: "Date",
      integrity: "Integrity",
    },
    events: {
      BatchCreated: "Created the batch",
      BatchListed: "Listed it for pickup",
      BatchReserved: "Reserved the pickup",
      ReservationReleased: "Released the reservation",
      BatchClaimed: "Picked it up",
      HandoverInitiated: "Handed it over",
      ReceiptConfirmed: "Confirmed receipt",
    },
  },

  form: {
    wallet: "Wallet address",
    walletHint: "The participant's MetaMask address, starting with 0x.",
    badWallet: "Enter a wallet address: 0x followed by 40 letters or digits.",
    checking: "Reading the wallet's roles",
    known: "Registered as",
    unknown: "This wallet has no saved profile yet.",
    currentRoles: "Roles on the blockchain",
    noRoles: "None",
    role: "Role",
    pickRole: "Pick a role.",
    choose: "Choose a role",
    hasRole: "already has it",
    alreadyHas: "This wallet already has this role.",
    working: "Working",
    toParticipants: "Back to participants",
    note: "You sign the transaction in MetaMask.",
  },

  register: {
    title: "Register a participant",
    intro:
      "Gives a wallet a role on the blockchain and saves its profile. Every field is required. You sign the transaction in MetaMask.",
    walletCard: "Wallet and role",
    profile: "Profile",
    nameHint: "Shown to other participants and on the public batch page.",
    locationHint: "Town or city, also shown on the public batch page.",
    contactHint: "Only you and the participant can see the contact details.",
    details: "Role details",
    detailsFirst: "Choose a role first to see its details.",
    submit: "Register",
    pending:
      "A registration is on chain, but the profile was not saved yet.",
    doneTitle: "Participant registered",
    done: (name, role) =>
      `${name} now has the ${role} role on the blockchain, and the profile is saved. They can sign in with this wallet now. If they are already signed in, they see the new role the next time they open the app.`,
    another: "Register another",
  },

  batches: {
    title: "Batches",
    intro:
      "Every batch whose farm record was saved, newest first, with the result of checking its records against the blockchain.",
    table: "All batches",
  },

  history: {
    title: "Role change history",
    table: "Changes",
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
    title: "Delivery delays",
    intro:
      "Delays that transporters reported when handing a batch over. Consumers see them on the trace page.",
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
    pick: "Pick a participant",
    noOne: "No participant holds a role.",
    manual: "Is the wallet not in the list? Enter its address.",
    manualOpen: "Enter an address",
    next: "Continue",
    back: "Back to the list",
    confirmTitle: "Confirm",
    nothing: "This wallet has no roles to revoke.",
    confirm: (name, role) =>
      `${name} will lose the ${role} role. They will not be able to record steps as ${role} anymore. Steps they already recorded stay on the blockchain.`,
    confirmYes: "Yes, revoke the role",
    pending: "A revoked role is on chain, but it was not saved yet.",
    doneTitle: "Role revoked",
    done: (name, role) => `${name} no longer has the ${role} role.`,
    another: "Revoke another",
  },
};
