import { t } from "../../i18n";
import { Box, CircularProgress, Typography } from "@mui/material";
import { readableError } from "../../api";
import Button from "../Button";
import Notice from "../Notice";

export function Loading({ text = t("app.loading") }) {
  return (
    <Box
      role="status"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        fontSize: 14,
        color: "text.secondary",
      }}
    >
      <CircularProgress size={16} color="inherit" aria-hidden />
      <span>{text}...</span>
    </Box>
  );
}

export function EmptyState({ children }) {
  return (
    <Typography variant="body2" sx={{ color: "text.secondary" }}>
      {children}
    </Typography>
  );
}

// Trying again cannot change these answers.
const NO_RETRY = [401, 403, 404];

export function ErrorMessage({ error, onRetry, retryText = t("tryAgain") }) {
  if (!error) return null;
  const { message } = readableError(error);
  const canRetry = onRetry && !NO_RETRY.includes(error.status);
  return (
    <Notice
      tone="danger"
      role="alert"
      action={
        canRetry && (
          <Button variant="secondary" size="small" onClick={() => onRetry()}>
            {retryText}
          </Button>
        )
      }
    >
      {message}
    </Notice>
  );
}
