import { isAxiosError } from "axios";
import i18n from "../i18n";
import { ApiError } from "./client";

// Every error the UI shows is a ready sentence under `errors.` in
// i18n/locales, in English and Arabic. The backend's `code` (API.md "Error
// codes") picks the sentence. The mocks and older answers have no code, so
// their English `error` text is matched as well, exactly or by its start.
// Anything else gets a general sentence; the server's own words are never
// shown.

// Backend codes (API.md "Error codes") to sentence keys.
const BY_CODE = {
  INVALID_JSON: "badRequest",
  INVALID_PAYLOAD: "badRequest",
  BODY_TOO_LARGE: "fileTooBig",
  UNSUPPORTED_ENCODING: "badRequest",
  NOT_FOUND: "notFound",
  TOO_MANY_REQUESTS: "tooMany",
  CAPTCHA_REQUIRED: "captchaRequired",
  CAPTCHA_UNAVAILABLE: "captchaUnavailable",
  INTERNAL_ERROR: "server",
  CHAIN_UNAVAILABLE: "chainUnavailable",
  SESSION_STORE_UNAVAILABLE: "server",
  INVALID_ADDRESS: "invalidAddress",
  INVALID_BATCH_ID: "invalidBatchId",
  INVALID_PROFILE_DETAILS: "invalidFields",
  INVALID_FILE_NAME: "badRequest",
  MISSING_FILE: "badRequest",
  UNSUPPORTED_FILE_TYPE: "fileType",
  FILE_TYPE_MISMATCH: "fileType",
  MISSING_TOKEN: "sessionExpired",
  INVALID_TOKEN: "sessionExpired",
  SESSION_SIGNED_OUT: "signedOut",
  SESSION_TOO_OLD: "sessionExpired",
  NONCE_EXPIRED: "loginFailed",
  MISSING_SIGNATURE: "loginFailed",
  INVALID_SIGNATURE: "loginFailed",
  SIGNATURE_MISMATCH: "loginFailed",
  NOT_FARMER: "notAllowed",
  NOT_MILL: "notAllowed",
  NOT_STORAGE: "notAllowed",
  NOT_EXPORTER: "notAllowed",
  NOT_IMPORTER: "notAllowed",
  NOT_RETAILER: "notAllowed",
  NOT_TRANSPORTER: "notAllowed",
  NOT_ADMIN: "notAllowed",
  NO_ROLE: "noRole",
  ROLE_REQUIRED_FOR_UPLOAD: "roleRequiredForUpload",
  NOT_CUSTODIAN: "notCustodian",
  NOT_PENDING_TARGET: "notCustodian",
  NOT_RECEIPT_CUSTODIAN: "notCustodian",
  TX_NOT_FROM_CALLER: "txNotFromCaller",
  CANNOT_RELEASE: "cannotRelease",
  APPLICATION_NOT_FOUND: "applicationNotFound",
  APPLICATION_ALREADY_PENDING: "alreadyApplied",
  APPLICATION_ALREADY_REVIEWED: "alreadyReviewed",
  APPLICATION_STATE_CHANGED: "alreadyReviewed",
  ALREADY_HAS_ROLE: "alreadyHasRole",
  DOES_NOT_HAVE_ROLE: "noSuchRole",
  ROLE_STATE_MISMATCH: "roleChanged",
  PARTICIPANT_NOT_FOUND: "participantNotFound",
  PROFILE_NOT_FOUND: "participantNotFound",
  FILE_NOT_FOUND: "fileNotFound",
  ATTACHMENT_NOT_STORED: "attachmentNotStored",
  ATTACHMENT_NOT_OWNED: "attachmentNotOwned",
  LICENSE_NOT_PDF: "licenceNotPdf",
  LICENSE_NOT_STORED: "licenceNotStored",
  LICENSE_NOT_OWNED: "otherWalletFile",
  CERTIFICATE_FILE_NOT_PDF: "certificateNotPdf",
  CERTIFICATE_FILE_NOT_STORED: "certificateNotStored",
  CERTIFICATE_FILE_NOT_OWNED: "otherWalletFile",
  BATCH_NOT_FOUND: "batchNotFound",
  NO_EVENTS: "batchNotFound",
  BATCH_ALREADY_EXISTS: "batchExists",
  BATCH_WRONG_STAGE: "conflict",
  BATCH_NOT_LISTED_BY_STAGE: "conflict",
  BATCH_NOT_LISTABLE: "notListable",
  BATCH_AT_FINAL_STAGE: "notListable",
  BATCH_IN_TRANSIT: "notListable",
  BATCH_NOT_LISTED: "batchNotListed",
  BATCH_NO_LONGER_LISTED: "jobOutdated",
  BATCH_NOT_RESERVED: "batchNotReserved",
  BATCH_NOT_RESERVED_BY_CALLER: "reserveFirst",
  BATCH_RESERVED_BY_OTHER: "reservedByOther",
  BATCH_RESERVED_AGAIN: "reservationChanged",
  NOT_OWNER: "notOwner",
  ALREADY_ADMIN: "alreadyAdmin",
  OWNER_CANNOT_BE_REMOVED: "ownerCannotBeRemoved",
  RESERVATION_BLOCKED: "reservationBlocked",
  BATCH_NOT_HANDOVER_READY: "conflict",
  DESTINATION_NOT_REGISTERED: "destinationInvalid",
  DESTINATION_WRONG_ROLE: "destinationInvalid",
  DESTINATION_UNAVAILABLE: "destinationUnavailable",
  DESTINATION_NOT_IN_DIRECTORY: "destinationInvalid",
  NO_CHAIN_DESTINATION: "destinationInvalid",
  TARGET_WRONG_ROLE: "destinationInvalid",
  TARGET_NOT_DESTINATION: "destinationInvalid",
  TRANSPORTER_UNAVAILABLE: "transporterUnavailable",
  JOB_NOT_FOUND: "jobNotFound",
  JOB_NOT_AVAILABLE: "jobNotAvailable",
  JOB_WRONG_STATUS: "jobChanged",
  JOB_NOT_RESERVED: "jobNotReserved",
  JOB_NOT_RESERVED_BY_TRANSPORTER: "reservationChanged",
  JOB_ALREADY_CLAIMED: "jobChanged",
  JOB_STATE_CHANGED: "jobChanged",
  NO_OPEN_JOB: "noOpenJob",
  NO_CLAIMED_JOB: "jobChanged",
  NOT_HOLDING_BATCH: "notCustodian",
  NO_PENDING_HANDOVER: "jobChanged",
  TX_NOT_FOUND: "txNotFound",
  TX_EVENT_NOT_FOUND: "txNotFound",
  TRANSACTION_WOULD_FAIL: "wouldFail",
  HASH_MISMATCH: "hashMismatch",
  BATCH_RECORD_MISSING: "recordMissing",
  INTAKE_RECORD_MISSING: "noMillIntake",
  RECEIPT_NOT_DEFINED_FOR_STAGE: "conflict",
  BATCH_ALREADY_RECORDED: "alreadySaved",
  RECORD_ALREADY_RECORDED: "alreadySaved",
  RESERVATION_ALREADY_RECORDED: "reservationSaved",
};

// Old answers and the mocks: server texts (API.md), matched exactly.
const BY_MESSAGE = {
  "job is not available": "jobNotAvailable",
  "batch not listed for pickup": "batchNotListed",
  "batch is no longer listed by this job's source": "jobOutdated",
  "batch not reserved for pickup": "reserveFirst",
  "batch reserved by another transporter": "reservedByOther",
  "transporter already gave up this batch": "reservationBlocked",
  "batch is not reserved by caller on chain": "reservationGone",
  "reservation already recorded off-chain": "reservationSaved",
  "job is not reserved": "jobNotReserved",
  "batch not reserved": "batchNotReserved",
  "job is not reserved by that transporter": "reservationChanged",
  "batch was reserved again by that transporter": "reservationChanged",
  "caller cannot release this reservation": "cannotRelease",
  "release event was not submitted by caller": "cannotRelease",
  "reserve event was not submitted by caller": "notAllowed",
  "no open transporter job for this batch": "noOpenJob",
  "participant already has this role": "alreadyHasRole",
  "wallet already has this role": "alreadyHasRole",
  "an application is already pending for this wallet": "alreadyApplied",
  "licence certificate file is not stored": "licenceNotStored",
  "licence certificate must be a PDF": "licenceNotPdf",
  "licence certificate was uploaded by another wallet": "otherWalletFile",
  "application is already approved": "alreadyApproved",
  "application is already rejected": "alreadyRejected",
  "participant does not have this role": "noSuchRole",
  "transporter is marked unavailable": "transporterUnavailable",
  "destination is marked unavailable": "destinationUnavailable",
  "no mill intake recorded off-chain for this batch yet": "noMillIntake",
  "batch already recorded off-chain": "alreadySaved",
  "record already recorded off-chain": "alreadySaved",
  "event details already recorded": "alreadySaved",
  "session signed out": "signedOut",
  "invalid address": "invalidAddress",
  "too many requests; try again in a minute": "tooMany",
};

// Server texts matched by how they start, in this order.
const BY_START = [
  ["attachment file is not stored", "attachmentNotStored"],
  [
    "transaction would fail: BatchCustody: reservation expired",
    "reservationExpired",
  ],
  ["transaction would fail", "wouldFail"],
  ["tx not found", "notFound"],
];

const BY_STATUS = {
  400: "badRequest",
  401: "sessionExpired",
  403: "notAllowed",
  404: "notFound",
  409: "conflict",
  413: "fileTooBig",
  415: "fileType",
  422: "badRequest",
  429: "tooMany",
};

function keyOfServer(err) {
  const text = String(err.message || "");
  // A reverted transaction names its reason; a run-out reservation has its
  // own sentence.
  if (/reservation expired/.test(text)) return "reservationExpired";
  if (err.code && BY_CODE[err.code]) return BY_CODE[err.code];
  if (BY_MESSAGE[text]) return BY_MESSAGE[text];
  const start = BY_START.find(([prefix]) => text.startsWith(prefix));
  if (start) return start[1];
  if (err.status === 404 && /batch/i.test(text)) return "batchNotFound";
  return BY_STATUS[err.status] || "server";
}

// Zod flatten() gives { fieldErrors: { name: ["message"] } }. The server's
// words are English, so each refused field gets one ready sentence.
function fieldNames(details) {
  return Object.keys((details && details.fieldErrors) || {});
}

// { key, fieldErrors } for an error: `key` is under `errors.` in the locales.
// `err.i18nKey` (set by the app's own errors) wins.
export function errorKey(err) {
  if (err && err.i18nKey) return err.i18nKey;
  if (err && (err.code === 4001 || err.code === "ACTION_REJECTED")) {
    return "rejected";
  }
  if (err instanceof ApiError) {
    if (
      (err.status === 400 || err.status === 422) &&
      fieldNames(err.details).length
    ) {
      return "invalidFields";
    }
    return keyOfServer(err);
  }
  if (err && err.code === "CALL_EXCEPTION") return "contractRejected";
  if (isAxiosError(err)) return "unreachable";
  return "unexpected";
}

// An app error with a ready sentence: throw appError("noMetaMask").
export function appError(key) {
  return Object.assign(new Error(key), { i18nKey: key });
}

// Turns API and wallet errors into { key, message, fieldErrors } for the UI.
// `message` is read when shown, so it follows the page's language.
export function readableError(err) {
  const key = errorKey(err);
  const names =
    err instanceof ApiError && (err.status === 400 || err.status === 422)
      ? fieldNames(err.details)
      : [];
  return {
    key,
    get message() {
      return i18n.t(`errors.${key}`);
    },
    // Kept as one object, because forms compare it to know when it changed.
    fieldErrors: Object.fromEntries(
      names.map((name) => [name, i18n.t("errors.fieldNotAccepted")]),
    ),
  };
}
