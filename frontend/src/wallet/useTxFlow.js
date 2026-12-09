import { t } from "../i18n";
import { useCallback, useRef, useState } from "react";
import { ApiError, appError, readableError, USE_MOCKS } from "../api";
import { refreshAll } from "../lib/queryClient";
import { useWallet } from "./useWallet";
import { sendPreparedTransaction } from "./sendTransaction";

// The steps of a transaction. The label is read when shown.
export const TX_STEPS = ["preparing", "wallet", "mining", "saving"].map(
  (key) => ({
    key,
    get label() {
      return t(`tx.steps.${key}`);
    },
  }),
);

const PENDING_PREFIX = "olive_pending_save:";

// 409s that mean this transaction's details are already saved: by the
// backend's draft reconciler (it saves a pending draft itself within about
// 30 s once the transaction is mined), or by an earlier save whose answer was
// lost. The record hash is on chain, so what is saved is this payload.
const ALREADY_SAVED = [
  "batch already recorded off-chain",
  "record already recorded off-chain",
  "event details already recorded",
  "reservation already recorded off-chain",
];

const alreadySaved = (err) =>
  err instanceof ApiError &&
  err.status === 409 &&
  ALREADY_SAVED.includes(err.message);
const IDLE = {
  step: "idle",
  failedStep: null,
  error: null,
  txHash: null,
  pending: null,
  result: null,
  warnings: null,
};

// The save kept for retry under `key`, or null. Lets other pages point to it.
export function readPendingSave(key) {
  return readPending(key);
}

function readPending(key) {
  try {
    const raw = localStorage.getItem(PENDING_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writePending(key, pending) {
  try {
    if (pending) {
      localStorage.setItem(PENDING_PREFIX + key, JSON.stringify(pending));
    } else {
      localStorage.removeItem(PENDING_PREFIX + key);
    }
  } catch {
    /* storage unavailable */
  }
}

function pendingState(pending) {
  return {
    ...IDLE,
    step: "error",
    failedStep: "saving",
    error: {
      key: "notSaved",
      get message() {
        return t("tx.notSaved");
      },
      fieldErrors: {},
    },
    txHash: pending.txHash,
    pending,
  };
}

// Prepare, sign, wait, save. `prepare(payload)` and `save(payload, txHash)`
// are api/ functions. The same payload object goes to both, so the record
// hash matches. If saving fails after mining, the payload and hash are kept
// in localStorage under `key`, and retrySave() never asks to sign again.
export function useTxFlow({ key, prepare, save }) {
  const wallet = useWallet();
  const decide = useRef(null);
  const [state, setState] = useState(() => {
    const pending = readPending(key);
    return pending ? pendingState(pending) : IDLE;
  });

  const runSave = useCallback(
    async (payload, txHash) => {
      setState((s) => ({ ...s, step: "saving", error: null, txHash }));
      try {
        const result = await save(payload, txHash);
        writePending(key, null);
        refreshAll();
        setState({ ...IDLE, step: "done", txHash, result });
        return result;
      } catch (err) {
        if (alreadySaved(err)) {
          // No answer body: the payload stands in for it (batchId, target).
          const result = { ...payload, txHash, alreadySaved: true };
          writePending(key, null);
          refreshAll();
          setState({ ...IDLE, step: "done", txHash, result });
          return result;
        }
        const pending = { payload, txHash };
        writePending(key, pending);
        setState({
          ...IDLE,
          step: "error",
          failedStep: "saving",
          error: readableError(err),
          txHash,
          pending,
        });
        return null;
      }
    },
    [key, save],
  );

  const run = useCallback(
    async (payload) => {
      if (readPending(key)) return null;
      const fail = (failedStep, err, txHash = null) => {
        setState({
          ...IDLE,
          step: "error",
          failedStep,
          error: readableError(err),
          txHash,
        });
        return null;
      };

      setState({ ...IDLE, step: "preparing" });
      let prepared;
      try {
        if (!USE_MOCKS) {
          if (!wallet.hasProvider) {
            throw appError("noMetaMask");
          }
          if (wallet.wrongChain && !(await wallet.switchChain())) {
            throw appError("switchNetworkFirst");
          }
        }
        prepared = await prepare(payload);
      } catch (err) {
        return fail("preparing", err);
      }

      // A pickup, delivery or receipt whose quantity differs from the
      // records before it (API.md "Quantity warnings before signing"). The
      // user can sign anyway or go back and change the quantity.
      const warnings = prepared.quantityWarnings || [];
      if (warnings.length) {
        const go = await new Promise((resolve) => {
          decide.current = resolve;
          setState((s) => ({ ...s, step: "review", warnings }));
        });
        decide.current = null;
        if (!go) {
          setState(IDLE);
          return null;
        }
      }

      let sentHash = null;
      let txHash;
      try {
        setState((s) => ({ ...s, step: "wallet" }));
        txHash = await sendPreparedTransaction(
          wallet.getSigner,
          prepared.transaction,
          (hash) => {
            sentHash = hash;
            setState((s) => ({ ...s, step: "mining", txHash: hash }));
          },
        );
      } catch (err) {
        return fail(sentHash ? "mining" : "wallet", err, sentHash);
      }

      return runSave(payload, txHash);
    },
    [key, prepare, wallet, runSave],
  );

  const retrySave = useCallback(() => {
    const pending = readPending(key);
    if (pending) runSave(pending.payload, pending.txHash);
  }, [key, runSave]);

  // Clears a finished or failed run. A pending save is never dropped.
  const reset = useCallback(() => {
    const pending = readPending(key);
    setState(pending ? pendingState(pending) : IDLE);
  }, [key]);

  // Answers the quantity warnings: sign anyway (true) or change the
  // quantity (false).
  const proceed = useCallback(() => decide.current && decide.current(true), []);
  const cancel = useCallback(() => decide.current && decide.current(false), []);

  const busy = ["preparing", "review", "wallet", "mining", "saving"].includes(
    state.step,
  );
  return { ...state, busy, run, retrySave, reset, proceed, cancel };
}
