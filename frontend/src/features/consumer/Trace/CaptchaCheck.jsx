import { useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { Box, Typography, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import Card from "../../../components/Card";

// hCaptcha's public test key passes every check. Set VITE_HCAPTCHA_SITE_KEY
// to the project's own key before the site goes live.
const TEST_KEY = "10000000-ffff-ffff-ffff-000000000001";
const SITE_KEY = import.meta.env.VITE_HCAPTCHA_SITE_KEY || TEST_KEY;

// The check shown after too many lookups. onPass gets the hCaptcha token,
// which the backend will check once it supports it.
export default function CaptchaCheck({ onPass }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const [problem, setProblem] = useState("");
  return (
    <Card>
      <Typography variant="display" component="h1" sx={{ mb: 1 }}>
        {t("trace.captcha.title")}
      </Typography>
      <Typography sx={{ mb: 2.5 }}>{t("trace.captcha.intro")}</Typography>
      <Box sx={{ minHeight: 78 }}>
        <HCaptcha
          sitekey={SITE_KEY}
          languageOverride={i18n.language}
          theme={theme.palette.mode === "dark" ? "dark" : "light"}
          onVerify={(token) => onPass(token)}
          onError={() => setProblem(t("trace.captcha.failed"))}
          onExpire={() => setProblem(t("trace.captcha.expired"))}
          onChalExpired={() => setProblem(t("trace.captcha.expired"))}
        />
      </Box>
      {problem && (
        <Typography role="alert" sx={{ mt: 1.5, color: "error.main" }}>
          {problem}
        </Typography>
      )}
    </Card>
  );
}
