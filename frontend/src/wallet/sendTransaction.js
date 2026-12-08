import { USE_MOCKS } from "../api";
import { mineMockTx } from "../mocks/batches";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const RECEIPT_POLL_MS = 1000;

// ethers looks for the receipt only when a new block arrives. Anvil makes a
// block per transaction, so after one missed look the next block may never
// come and tx.wait() hangs. This asks every second as well. tx.wait() is still
// needed: it notices a transaction sped up or cancelled in MetaMask.
async function waitForReceipt(tx) {
  let done = false;
  async function poll() {
    while (!done) {
      await wait(RECEIPT_POLL_MS);
      const receipt = await tx.provider
        .getTransactionReceipt(tx.hash)
        .catch(() => null);
      if (receipt) return receipt;
    }
    return null;
  }
  try {
    return await Promise.race([tx.wait(), poll()]);
  } finally {
    done = true;
  }
}

// Sends a prepared transaction ({ to, data, value }) and waits until it is
// mined. onSent(hash) runs once the wallet has sent it. Returns the hash.
// With mocks on, MetaMask is skipped and the mock chain mines it.
export async function sendPreparedTransaction(getSigner, transaction, onSent) {
  if (USE_MOCKS) {
    await wait(600);
    const hash = mineMockTx(transaction);
    onSent(hash);
    await wait(800);
    return hash;
  }

  const signer = await getSigner();
  const tx = await signer.sendTransaction({
    to: transaction.to,
    data: transaction.data,
    value: transaction.value,
  });
  onSent(tx.hash);
  const receipt = await waitForReceipt(tx);
  if (!receipt || receipt.status !== 1) {
    throw Object.assign(new Error("txFailed"), {
      code: "CALL_EXCEPTION",
      i18nKey: "txFailed",
    });
  }
  return tx.hash;
}
