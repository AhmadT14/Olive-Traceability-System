import { useState } from "react";
import { readableError, signOutParticipant } from "../../../api";
import Button from "../../../components/Button";
import { TEXT } from "../strings";
import "./style.css";

const T = TEXT.signOut;

// Ends every session of a wallet, after a second click to confirm. A new
// MetaMask sign-in still works. `compact` for a table row.
export default function SignOutWallet({ address, name, compact = false }) {
  const [step, setStep] = useState("idle");
  const [error, setError] = useState("");

  async function confirm() {
    setStep("working");
    setError("");
    try {
      await signOutParticipant(address);
      setStep("done");
    } catch (err) {
      setError(readableError(err).message);
      setStep("idle");
    }
  }

  if (step === "done") {
    return (
      <span className="sign-out-wallet__done" role="status">
        {T.done(name)}
      </span>
    );
  }

  return (
    <span className={`sign-out-wallet${compact ? " sign-out-wallet--compact" : ""}`}>
      {step === "idle" && (
        <Button variant="secondary" onClick={() => setStep("confirm")}>
          {T.button}
        </Button>
      )}
      {step !== "idle" && (
        <>
          <span>{T.confirm(name)}</span>
          <span className="sign-out-wallet__buttons">
            <Button
              variant="danger"
              onClick={confirm}
              disabled={step === "working"}
            >
              {step === "working" ? T.working : T.yes}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setStep("idle")}
              disabled={step === "working"}
            >
              {T.cancel}
            </Button>
          </span>
        </>
      )}
      {error && (
        <span className="sign-out-wallet__error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
