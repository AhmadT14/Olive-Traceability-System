import { Box, Link as MuiLink, Paper, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link, Navigate } from "react-router-dom";
import { CHAIN_ID } from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import Button from "../../../components/Button";
import Notice from "../../../components/Notice";
import { useErrorText } from "../../../i18n/useTexts";
import { useWallet } from "../../../wallet/useWallet";
import CenterPage from "../CenterPage";

export default function Login() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { session, login, loggingIn, error } = useAuth();
  const wallet = useWallet();

  if (session) return <Navigate to="/app" replace />;

  const message = errorText(error || wallet.error);
  return (
    <CenterPage account={false}>
      <Paper
        variant="outlined"
        sx={{
          display: "grid",
          gap: 2.25,
          p: { xs: 3, sm: 5 },
          borderRadius: "18px",
        }}
      >
        <div>
          <Typography variant="overline">{t("login.eyebrow")}</Typography>
          <Typography variant="h1">{t("login.title")}</Typography>
        </div>
        <Typography sx={{ fontSize: 15, color: "text.secondary" }}>
          {t("login.intro")}
        </Typography>
        {!wallet.hasProvider && (
          <Notice tone="danger" role="alert">
            {t("login.noWallet")}
          </Notice>
        )}
        {wallet.wrongChain && (
          <Notice>{t("login.wrongChain", { chain: CHAIN_ID })}</Notice>
        )}
        {message && (
          <Notice tone="danger" role="alert">
            {message}
          </Notice>
        )}
        <Button
          onClick={login}
          disabled={loggingIn || !wallet.hasProvider}
          fullWidth
          sx={{ py: 1.5, fontSize: 16 }}
        >
          {loggingIn ? t("login.waiting") : t("login.submit")}
        </Button>
        <Box
          sx={{
            pt: 2,
            borderTop: 1,
            borderColor: "ui.divider",
            fontSize: 13,
            color: "text.secondary",
          }}
        >
          {t("login.justTrace")}{" "}
          <MuiLink component={Link} to="/trace" sx={{ fontWeight: 600 }}>
            {t("login.traceLink")}
          </MuiLink>
          {". "}
          {t("login.noSignIn")}
        </Box>
      </Paper>
    </CenterPage>
  );
}
