import { useCallback, useMemo, useState } from "react";
import { Snackbar } from "@mui/material";
import Notice from "../Notice";
import { ToastContext } from "./context";

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  const show = useCallback((message, tone = "danger") => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <Snackbar
          key={toast.id}
          open
          autoHideDuration={5000}
          onClose={(event, reason) => reason !== "clickaway" && setToast(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        >
          <Notice
            tone={toast.tone}
            role="alert"
            sx={{ maxWidth: 360, boxShadow: 4 }}
          >
            {toast.message}
          </Notice>
        </Snackbar>
      )}
    </ToastContext.Provider>
  );
}
