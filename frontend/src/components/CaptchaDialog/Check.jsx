import { useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { Box, Typography, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";

// hCaptcha's public test key passes every check. Set VITE_HCAPTCHA_SITE_KEY
// to the project's own key before the site goes live.
const TEST_KEY = "10000000-ffff-ffff-ffff-000000000001";
const SITE_KEY = import.meta.env.VITE_HCAPTCHA_SITE_KEY || TEST_KEY;

// The hCaptcha box. onPass gets the token, which the backend checks. `again`
// says that the last one was refused.
export default function Check({ again, onPass }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const [problem, setProblem] = useState(again ? "failed" : "");
  return (
    <>
      <Box sx={{ minHeight: 78 }}>
        <HCaptcha
          sitekey={SITE_KEY}
          languageOverride={i18n.language}
          theme={theme.palette.mode === "dark" ? "dark" : "light"}
          onVerify={onPass}
          onError={() => setProblem("failed")}
          onExpire={() => setProblem("expired")}
          onChalExpired={() => setProblem("expired")}
        />
      </Box>
      {problem && (
        <Typography role="alert" sx={{ mt: 1.5, color: "error.main" }}>
          {t(`captcha.${problem}`)}
        </Typography>
      )}
    </>
  );
}
