import { Box, Link as MuiLink, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getHealth } from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import Badge from "../../../components/Badge";
import { useLoad } from "../../../hooks/useLoad";
import BatchSearchBox from "../BatchSearchBox";
import { pageEdges } from "../pageEdges";
import PublicHeader from "../PublicHeader";

function SystemStatus() {
  const { t } = useTranslation();
  const health = useLoad(["health"], getHealth);
  let badge = (
    <Badge tone="danger" dot>
      {t("home.unreachable")}
    </Badge>
  );
  if (health.loading && !health.data)
    badge = <Badge>{t("home.checking")}</Badge>;
  else if (health.data && health.data.ok) {
    badge = (
      <Badge tone="success" dot>
        {t("home.connected")}
      </Badge>
    );
  }
  return (
    <Box
      component="span"
      sx={{ display: "flex", alignItems: "center", gap: 1 }}
    >
      {t("home.status")} {badge}
    </Box>
  );
}

// The batch code search on a page of its own, without the landing page.
export default function TraceSearch() {
  const { t } = useTranslation();
  const { session } = useAuth();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <PublicHeader />
      <Box
        component="main"
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          px: { xs: 2.5, sm: 5 },
          py: 6,
          textAlign: { xs: "start", sm: "center" },
        }}
      >
        <Typography
          variant="overline"
          sx={{ width: "100%", mb: 2, fontSize: 13 }}
        >
          {t("home.eyebrow")}
        </Typography>
        <Typography
          variant="h1"
          sx={{
            maxWidth: 880,
            fontSize: "clamp(2.5rem, 6vw, 4.25rem)",
            textWrap: "balance",
          }}
        >
          {t("home.title")}
        </Typography>
        <Typography
          sx={{
            maxWidth: 600,
            mt: 2.5,
            fontSize: { xs: 16, sm: 19 },
            color: "text.secondary",
            textWrap: "pretty",
          }}
        >
          {t("home.intro")}
        </Typography>
        <Box sx={{ width: "100%", maxWidth: 560, mt: 5 }}>
          <BatchSearchBox demos />
        </Box>
      </Box>
      <Box
        component="footer"
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          ...pageEdges,
          py: 2.5,
          borderTop: 1,
          borderColor: "ui.border",
          fontSize: 14,
          color: "text.secondary",
        }}
      >
        <span>
          {t("home.members")}{" "}
          <MuiLink
            component={Link}
            to={session ? "/app" : "/login"}
            sx={{ fontWeight: 600 }}
          >
            {session ? t("dashboard") : t("signIn")}
          </MuiLink>
        </span>
        <SystemStatus />
      </Box>
    </Box>
  );
}
