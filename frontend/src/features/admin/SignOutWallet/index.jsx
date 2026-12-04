import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { readableError, signOutParticipant } from "../../../api";
import Button from "../../../components/Button";
import { TEXT } from "../strings";

const T = TEXT.signOut;

// Ends every session of a wallet, after a second click to confirm. A new
// MetaMask sign-in still works.
export default function SignOutWallet({ address, name }) {
  const [step, setStep] = useState("idle");
  const [error, setError] = useState("");
  const working = step === "working";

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
      <Typography
        variant="body2"
        role="status"
        sx={{ fontWeight: 600, color: "success.main" }}
      >
        {T.done(name)}
      </Typography>
    );
  }

  return (
    <div>
      {step === "idle" ? (
        <Button variant="secondary" onClick={() => setStep("confirm")}>
          {T.button}
        </Button>
      ) : (
        <>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {T.confirm(name)}
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Button
              variant="danger"
              size="small"
              onClick={confirm}
              disabled={working}
            >
              {working ? T.working : T.yes}
            </Button>
            <Button
              variant="secondary"
              size="small"
              onClick={() => setStep("idle")}
              disabled={working}
            >
              {T.cancel}
            </Button>
          </Box>
        </>
      )}
      {error && (
        <Typography
          variant="body2"
          role="alert"
          sx={{ mt: 1, color: "error.main" }}
        >
          {error}
        </Typography>
      )}
    </div>
  );
}
