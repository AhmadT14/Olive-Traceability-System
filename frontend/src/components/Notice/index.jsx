import { Alert } from "@mui/material";

const SEVERITY = {
  success: "success",
  warning: "warning",
  danger: "error",
  neutral: "info",
};

// A tinted message box, with an optional button or link on its side.
export default function Notice({
  tone = "warning",
  role = "status",
  children,
  ...rest
}) {
  return (
    <Alert severity={SEVERITY[tone]} role={role} {...rest}>
      {children}
    </Alert>
  );
}
