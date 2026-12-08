import { isAxiosError } from "axios";
import i18n from "../i18n";
import { ApiError } from "./client";

// Every error the UI shows is a ready sentence under `errors.` in
// i18n/locales, in English and Arabic. The backend answers with an English
// `error` text and no code, so its known texts (API.md) are matched here,
// exactly or by their start. Anything else gets a general sentence; the
// server's own words are never shown.

// Server texts (API.md), matched exactly.
const BY_MESSAGE = {
  "job is not available": "jobNotAvailable",
  "batch not listed for pickup": "batchNotListed",
  "batch is no longer listed by this job's source": "jobOutdated",
  "batch not reserved for pickup": "reserveFirst",
  "batch reserved by another transporter": "reservedByOther",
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
