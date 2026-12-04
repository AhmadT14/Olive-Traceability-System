import { QUANTITY_TEXT } from "../../components/QuantityWarnings/strings";
import { CERTIFICATE_TEXT } from "../../forms/CertificateField/strings";
import { MESSAGES } from "../../forms/messages";

// Every text shown on the public pages. ar.js has the same keys in Arabic, so
// keep user-facing words here and out of the components.
const en = {
  brandName: "Zaytuna",
  brandSuffix: "Trace",
  switchTo: "العربية",
  switchLanguage: "ar",
  copy: "Copy",
  copied: "Copied",
  darkMode: "Dark mode",
  lightMode: "Light mode",
  signIn: "Sign in",
  dashboard: "Go to my dashboard",
  dashboardShort: "Dashboard",
  links: { about: "About", trace: "Trace a batch" },
  tryAgain: "Try again",

  home: {
    eyebrow: "Palestinian olive oil, traced on the blockchain",
    title: "Where does your olive oil come from?",
    intro:
      "Enter the batch code printed on the label, or scan the QR code with your phone's camera, to follow the oil from the farm to the shop.",
    mockHint: "Mock mode is on. Try",
    members: "Farm, mill or other supply chain member?",
    status: "System status",
    checking: "Checking",
    connected: "Connected",
    unreachable: "Not reachable",
  },

  search: {
    label: "Batch code",
    placeholder: "NAB-2026-7K3Q",
    submit: "Trace this batch",
    submitShort: "Trace",
    empty: "Enter the batch code from the label.",
    tooLong: "A batch code has at most 64 characters.",
  },

  trace: {
    batch: "Batch",
    reached_one: "{{count}} of 6 stages",
    reached_other: "{{count}} of 6 stages",
    recordsMatch_one: "{{count}} record matches",
    recordsMatch_other: "{{count}} records match",
    records_one: "{{count}} record",
    records_other: "{{count}} records",
    changed: "Changed",
    delayed: "Delayed {{minutes}} min",
    product: { olives: "Olives", oil: "Olive oil" },
    now: {
      Created: "Now at",
      Listed: "Waiting for pickup at",
      Reserved: "Waiting for pickup at",
      PendingHandover: "Delivered to",
    },
    pendingSuffix: ", waiting for them to confirm",
    loading: "Loading the journey of this batch",
    loadingStep: "Loading",
    notFoundTitle: "Batch not found",
    notFound:
      "We could not find this batch. Check the code on the label and try again.",
    error: "We could not load this batch right now. Try again in a moment.",
    another: "Check another batch",
    journeyTitle: "The journey",
    onTheWay: "On the way",
    notYet: "Not yet",
    noDetails: "The details for this step were not saved.",
    unknownFacility: "Registered participant",
    stages: {
      Farm: { title: "Grown and harvested", role: "Farm" },
      Mill: { title: "Pressed into oil", role: "Olive mill" },
      Storage: { title: "Stored", role: "Storage" },
      Exporter: { title: "Exported", role: "Exporter" },
      Importer: { title: "Imported", role: "Importer" },
      Retailer: { title: "At the shop", role: "Retailer" },
    },
    recordNames: {
      BatchCreated: "Harvest",
      ReceiptConfirmed: "On arrival",
      BatchListed: "Before leaving",
      BatchClaimed: "Pickup",
      HandoverInitiated: "Delivery",
    },
    transport: {
      by: "Transported by",
      inTransit: "On the road with",
      details: "Transport details",
    },
    footer:
      "Each member of the supply chain records its own step. A fingerprint of every record is stored on the blockchain, so a later change to a record shows up on this page.",
  },

  integrity: {
    verified: {
      title: "Verified on the blockchain",
      text: "Every record on this page matches the fingerprint stored on the blockchain when it was made. Nobody has changed them since.",
    },
    mismatch: {
      title: "Records do not match",
      text: "At least one record on this page was changed after it was registered on the blockchain. Treat this batch with caution.",
    },
    incomplete: {
      title: "Partly verified",
      text: "Some steps have no saved records yet, so they could not be checked.",
    },
    unavailable: {
      title: "Records not checked",
      text: "The check against the blockchain did not answer. The journey is shown without it.",
    },
    checking: "Checking the records against the blockchain",
    proof: "Show the blockchain proof",
    hideProof: "Hide the blockchain proof",
    step: "Step",
    block: "Block",
    transaction: "Transaction",
    result: "Result",
    status: {
      verified: "Matches",
      hash_mismatch: "Changed",
      metadata_mismatch: "Wrong record type",
      event_not_found_on_chain: "Not on the blockchain",
      unverifiable: "Cannot be checked",
      none: "No record saved",
    },
  },

  events: {
    BatchCreated: "Registered by the farm",
    BatchListed: "Listed for pickup",
    BatchClaimed: "Picked up",
    HandoverInitiated: "Delivered",
    ReceiptConfirmed: "Receipt confirmed",
  },

  // Empty in English: forms/fields.js already has the English labels and units.
  fields: {},
  units: {},
  choices: {},

  // Quantities that differ between two steps.
  quantities: QUANTITY_TEXT,

  // Files attached to a record, with the result of the file check.
  files: {
    title: "Attached file",
    missingFile: "not available",
    status: { verified: "Matches", mismatch: "Changed", missing: "Missing" },
  },

  login: {
    eyebrow: "Supply chain members",
    title: "Sign in",
    intro:
      "Connect your MetaMask wallet and sign a message to prove you own it. No transaction is sent and no fee is charged.",
    noWallet:
      "MetaMask was not found in this browser. Install the extension and reload.",
    wrongChain:
      "MetaMask is on the wrong network. Signing in will switch it to chain {{chain}}.",
    submit: "Connect and sign in",
    waiting: "Waiting for wallet",
    justTrace: "Only want to check a bottle?",
    traceLink: "Trace a batch",
    noSignIn: "No sign in is needed.",
  },

  notFound: {
    title: "Page not found",
    text: "The page you asked for does not exist.",
    home: "Back to home",
  },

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
    role: "Role",
    choose: "Choose a role",
    pickRole: "Pick a role.",
    nameHint:
      "Your farm, company or facility name. Shown to other participants and on the public batch page.",
    locationHint: "Town or city, also shown on the public batch page.",
    certificationsHint:
      "For example organic or ISO 22000. If you have none, write None.",
    details: "Role details",
    licence: "Licence certificate",
    needLicence: "Attach your licence certificate as a PDF.",
    note: "Every field is required. Only you and the ministry can see your contact details.",
    submit: "Send application",
    sending: "Sending",
  },

  application: {
    role: "Role",
    sent: "Sent on",
    reviewed: "Reviewed on",
    licence: "Licence certificate",
    reason: "Reason",
    pendingTitle: "Application sent",
    pending:
      "Your application for the {{role}} role is waiting for the ministry. Check back later.",
    refresh: "Check again",
    approvedTitle: "Application approved",
    approved: "The ministry gave this wallet the {{role}} role.",
    start: "Start",
    starting: "Opening",
    approvedButNoRole:
      "Still on this page after pressing Start? The role may have been removed since.",
    applyAgain: "Apply again",
    rejectedTitle: "Application rejected",
    rejected: "The ministry rejected your application for the {{role}} role.",
  },

  roles: {
    FARMER: "Farmer",
    TRANSPORTER: "Transporter",
    MILL: "Olive mill",
    STORAGE: "Storage",
    EXPORTER: "Exporter",
    IMPORTER: "Importer",
    RETAILER: "Retailer",
  },

  // Empty in English: the forms already have the English words.
  profileFields: {},
  validation: MESSAGES,
  certificate: CERTIFICATE_TEXT,
  errors: {},

  about: {
    nav: {
      problem: "The problem",
      how: "How it works",
      verify: "Verification",
      roles: "Who uses it",
    },
    hero: {
      eyebrow: "Palestinian olive oil supply chain",
      title: "Every bottle, traced from the tree to the shop.",
      text: "Each step of a batch is signed by the person who handled it and fingerprinted on a blockchain. Anyone can check where the oil came from, and whether its records were changed.",
      example: "Example",
      verified: "Verified",
      nowAt: "Now at",
      photo: "Palestinian farmers on ladders picking olives near Jenin",
    },
    problem: {
      title: "Oil passes through many hands. Each keeps its own records.",
      items: [
        "It is hard to know a product's origin and everyone who handled it.",
        "A record changed afterwards goes unnoticed.",
        "When something goes wrong, nobody can tell which step is responsible.",
      ],
      note: "In Palestine, checkpoints, movement barriers and damaged roads also delay transport, and these delays are rarely recorded anywhere the buyer can see.",
    },
    how: {
      title: "Six stages, one shared history.",
      text: "A batch moves from farm to retailer. Between every two stages a transporter carries it, and every handover is signed on the chain.",
      stages: [
        ["Farm", "Creates the batch with harvest details and picks the mill."],
        ["Olive mill", "Presses and bottles, prints the QR label."],
        ["Storage", "Receives, stores and sends the oil on."],
        ["Exporter", "Receives and ships to the importer."],
        ["Importer", "Receives and sends to the retailer."],
        ["Retailer", "Checks the history, then receives the final batch."],
      ],
      legTitle: "Each transport leg, in five signed steps",
      steps: [
        ["List", "The holder lists the batch with its next destination."],
        ["Reserve", "A transporter reserves it for up to 48 hours."],
        ["Claim", "The transporter picks it up and takes custody."],
        ["Hand over", "The transporter hands it to the named receiver."],
        ["Confirm", "The receiver confirms. The contract checks their role."],
      ],
    },
    verify: {
      eyebrow: "How records are verified",
      title:
        "The details stay in a database. Their fingerprint lives on the chain.",
      text: "If a stored record changes, its fingerprint no longer matches the one on the blockchain, and the trace page shows it.",
      results: {
        verified: ["Verified", "Every stored record matches."],
        mismatch: ["Mismatch", "A record was changed."],
        incomplete: [
          "Incomplete",
          "A check could not be completed, for example because no record was saved.",
        ],
      },
      steps: [
        [
          "Fill in the details",
          "The backend checks them, calculates a Keccak-256 fingerprint and saves a draft.",
        ],
        ["Sign with your wallet", "Private keys never reach the backend."],
        [
          "Mined and stored",
          "The backend checks the transaction on chain, then stores the details.",
        ],
        [
          "Checked on every view",
          "Each stored record is fingerprinted again and compared with the chain.",
        ],
      ],
      note: "A matching fingerprint shows a record did not change after it was submitted. It cannot prove that what the participant entered was true in the first place.",
    },
    roles: {
      title: "A dashboard for every role. No account needed to check a bottle.",
      signIn: "Sign in with your wallet",
      list: [
        [
          "Consumer",
          "Scans the QR code or enters the batch code to see the history, without signing in.",
        ],
        [
          "Farmer",
          "Creates a batch with its harvest details and chooses the mill.",
        ],
        [
          "Mill",
          "Receives olives, records pressing and bottling, prints the QR label.",
        ],
        [
          "Transporter",
          "Reserves, picks up and delivers batches between parties.",
        ],
        ["Storage", "Receives the batch, stores it and sends it on."],
        ["Exporter", "Receives the batch and sends it to the importer."],
        ["Importer", "Receives the batch and sends it to the retailer."],
        [
          "Retailer",
          "Checks the history, then receives the batch, the last stage.",
        ],
        [
          "Admin",
          "Registers participants, reviews role applications, revokes roles.",
        ],
      ],
    },
    footer: {
      photo: "Harvest photo near Jenin by",
      photoCut: "resized and cropped",
      project:
        "Graduation project: Blockchain-Based Traceability System for the Palestinian Olive Oil Supply Chain.",
      university: "Palestine Technical University - Kadoorie",
      department:
        "Computer Systems Engineering, College of Engineering and Technology",
      supervisor: "Supervisor: Dr. Anas Melhem",
      team: "Team",
      people: [
        "Ahmad Tayeh: smart contracts",
        "Basil Droubi: database and backend",
        "Bayan Safarini: frontend",
      ],
    },
  },
};

export default en;
