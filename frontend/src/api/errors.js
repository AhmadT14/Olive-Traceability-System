import { isAxiosError } from "axios";
import { ApiError } from "./client";

function sentence(text) {
  const s = String(text || "").trim();
  if (!s) return "";
  return s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? "" : ".");
}

// Zod flatten() gives { fieldErrors: { name: ["message"] } }.
function flatFieldErrors(details) {
  const fieldErrors = (details && details.fieldErrors) || {};
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([name, messages]) => [
      name,
      Array.isArray(messages) ? messages.join(", ") : String(messages),
    ]),
  );
}

function plain(message) {
  return { message, fieldErrors: {} };
}

// 409s with their own text: admin role changes, signup, availability and job
// reservations. Others get the generic batch state text.
const CONFLICTS = {
  "job is not available":
    "This job is not open any more. Another transporter may have reserved it.",
  "batch not listed for pickup":
    "This batch is not waiting for pickup any more. Reload the job board.",
  "batch is no longer listed by this job's source":
    "This job is out of date. Reload the job board.",
  "batch not reserved for pickup":
    "Reserve this job on the job board before you pick it up.",
  "batch reserved by another transporter":
    "Another transporter reserved this batch.",
  "batch is not reserved by caller on chain":
    "The blockchain does not show your reservation any more. Reload the page.",
  "reservation already recorded off-chain":
    "This reservation is already saved.",
  "job is not reserved": "This job is not reserved any more. Reload the page.",
  "batch not reserved": "This batch is not reserved any more. Reload the page.",
  "job is not reserved by that transporter":
    "The reservation changed in the meantime. Reload the page.",
  "participant already has this role": "This wallet already has this role.",
  "wallet already has this role": "This wallet already has this role.",
  "an application is already pending for this wallet":
    "You already sent an application. Wait for the ministry to review it.",
  "licence certificate file is not stored":
    "The licence certificate is not on the server. Remove it and choose it again.",
  "application is already approved":
    "This application was already approved. Reload the page.",
  "application is already rejected":
    "This application was already rejected. Reload the page.",
  "participant does not have this role":
    "This wallet does not have this role, so there is nothing to revoke.",
  "transporter is marked unavailable":
    "You are marked as unavailable. Mark yourself available in Settings to claim jobs.",
  "destination is marked unavailable":
    "That destination is marked as unavailable. Reload the page and pick another one.",
};

// 409 "attachment file is not stored: <sha256>" from a record prepare.
const NOT_STORED = "attachment file is not stored";

const OTHER_WALLET = "licence certificate was uploaded by another wallet";

// Turns API and wallet errors into { message, fieldErrors } for the UI.
export function readableError(err) {
  if (err && (err.code === 4001 || err.code === "ACTION_REJECTED")) {
    return plain("You rejected the request in MetaMask.");
  }
  if (err instanceof ApiError) {
    const text = sentence(err.message);
    switch (err.status) {
      case 400:
      case 422: {
        const fieldErrors = flatFieldErrors(err.details);
        return {
          message: Object.keys(fieldErrors).length
            ? "Some fields are not valid. Check the marked fields."
            : text,
          fieldErrors,
        };
      }
      case 401:
        return plain("Your session expired. Sign in again.");
      case 403:
        // The server keeps only the first upload of the same bytes.
        if (err.message === OTHER_WALLET) {
          return plain(
            "Another wallet already uploaded this same file. Choose a different PDF of your licence.",
          );
        }
        return plain(`You are not allowed to do this. ${text}`);
      case 404:
        return plain(`Not found. ${text}`);
      case 413:
        return plain("The file is larger than 5 MB.");
      case 415:
        return plain(
          "This file type is not accepted, or the file does not match its type. Use PDF, PNG, JPEG or WebP.",
        );
      case 429:
        return plain(
          "Too many attempts in a short time. Wait a minute and try again.",
        );
      case 409:
        if (String(err.message).startsWith(NOT_STORED)) {
          return plain(
            "One of the attached files is not on the server. Remove it and attach it again.",
          );
        }
        if (CONFLICTS[err.message]) {
          return plain(CONFLICTS[err.message]);
        }
        return plain(
          `This does not match the current state of the batch. ${text}`,
        );
      default:
        return plain(`The server had a problem. ${text}`);
    }
  }
  if (err && err.code === "CALL_EXCEPTION") {
    return plain(
      "The contract rejected the transaction. The batch may have changed, so reload and try again.",
    );
  }
  if (isAxiosError(err)) {
    return plain("Could not reach the server.");
  }
  return plain(
    sentence(
      (err && (err.shortMessage || err.message)) || "Something went wrong",
    ),
  );
}
