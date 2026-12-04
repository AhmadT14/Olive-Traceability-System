import { Box, Button as MuiButton, Link as MuiLink } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuth } from "../../../auth/useAuth";
import Brand from "../../../components/Brand";
import Button from "../../../components/Button";
import ThemeToggle from "../../../components/ThemeToggle";
import { pageEdges } from "../pageEdges";
import { useLanguageSwitch } from "../PublicLanguage/context";

// The landing page, and the batch search on its own page.
const LINKS = { about: "/", trace: "/trace" };

// Top of the public pages: the name, the color mode, the language, and sign
// in (or the dashboard). `nav` goes in the middle, and `link` is the text
// link before the buttons: "about" or "trace". `sticky` keeps it in view.
export default function PublicHeader({
  nav,
  sticky = false,
  link = "about",
  account = true,
}) {
  const { t } = useTranslation();
  const choose = useLanguageSwitch();
  const { session } = useAuth();
  const other = t("switchLanguage");

  return (
    <Box
      component="header"
      sx={{
        borderBottom: 1,
        borderColor: "ui.border",
        ...(sticky && {
          position: "sticky",
          top: 0,
          zIndex: "appBar",
          bgcolor: "ui.glass",
          backdropFilter: "blur(8px)",
        }),
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: { xs: 1, sm: 2 },
          ...pageEdges,
          py: { xs: 1.5, sm: 2 },
        }}
      >
        <Brand shrink />
        {nav}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {LINKS[link] && (
            <MuiLink
              component={Link}
              to={LINKS[link]}
              underline="hover"
              color="text.primary"
              sx={{ display: { xs: "none", sm: "inline" }, mx: 1, fontSize: 15 }}
            >
              {t(`links.${link}`)}
            </MuiLink>
          )}
          <ThemeToggle />
          <MuiButton
            variant="outlined"
            color="inherit"
            size="small"
            lang={other}
            onClick={() => choose(other)}
            sx={{ borderRadius: 999, fontWeight: 400 }}
          >
            {t("switchTo")}
          </MuiButton>
          {account && (
            <Button
              to={session ? "/app" : "/login"}
              size="small"
              sx={{
                borderRadius: 999,
                bgcolor: "primary.dark",
                whiteSpace: "nowrap",
              }}
            >
              {session ? t("dashboardShort") : t("signIn")}
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );
}
