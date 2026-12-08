import { toQuantity } from "ethers";
import { conflict } from "../errors.js";

// Extracts a readable revert reason from an ethers error.
export function revertReason(err) {
  return err.reason ?? err.revert?.name ?? "execution reverted";
}

// Estimates gas for an unsigned transaction and returns it ready to sign, or a conflict if it would revert.
export async function simulateTransaction(
  provider,
  chainId,
  from,
  transaction,
) {
  let gas;
  try {
    gas = await provider.estimateGas({ ...transaction, from });
  } catch (err) {
    if (err.code === "CALL_EXCEPTION") {
      throw conflict(
        "TRANSACTION_WOULD_FAIL",
        `transaction would fail: ${revertReason(err)}`,
      );
    }
    throw err;
  }
  return { ...transaction, from, chainId, gas: toQuantity(gas) };
}
