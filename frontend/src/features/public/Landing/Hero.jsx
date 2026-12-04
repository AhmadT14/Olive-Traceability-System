import { Box, Link as MuiLink, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuth } from "../../../auth/useAuth";
import Badge from "../../../components/Badge";
import BatchSearchBox from "../BatchSearchBox";
import { columns } from "./layout";
import { pageEdges } from "../pageEdges";

const STAGES = [1, 2, 3, 4, 5, 6];

// A made-up batch, to show what the trace page answers.
function ExampleBatch() {
  const { t } = useTranslation();
  return (
    <Box
      sx={{
        position: "absolute",
        left: 20,
        right: 20,
        bottom: 20,
        display: "grid",
        gap: 1.25,
        px: 2.25,
        py: 2,
        borderRadius: "14px",
        bgcolor: "background.default",
      }}
    >
      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
        {t("about.hero.example")}
      </Typography>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Typography variant="mono">DEMO-1</Typography>
        <Badge tone="success" dot>
          {t("about.hero.verified")}
        </Badge>
      </Box>
      <Box
        aria-hidden
        sx={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 0.5 }}
      >
        {STAGES.map((n) => (
          <Box
            key={n}
            sx={{ height: 6, borderRadius: "3px", bgcolor: "primary.main" }}
          />
        ))}
      </Box>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {t("about.hero.nowAt")}{" "}
        <Box component="bdi" sx={{ fontWeight: 600, color: "text.primary" }}>
          Green Table Market
        </Box>
        {" · "}
        <bdi>Amman</bdi>
      </Typography>
    </Box>
  );
}

export default function Hero() {
  const { t } = useTranslation();
  const { session } = useAuth();
  return (
    <Box
      component="section"
      sx={{
        ...pageEdges,
        display: "grid",
        gridTemplateColumns: columns(440),
        alignItems: "center",
        gap: 7,
        py: { xs: 6, md: 9 },
      }}
    >
      <Box sx={{ display: "grid", gap: 3 }}>
        <Typography variant="overline" sx={{ fontSize: 13 }}>
          {t("about.hero.eyebrow")}
        </Typography>
        <Typography
          variant="h1"
          sx={{ fontSize: "clamp(2.75rem, 6vw, 4.5rem)", textWrap: "balance" }}
        >
          {t("about.hero.title")}
        </Typography>
        <Typography sx={{ maxWidth: 520, fontSize: 19, color: "text.secondary" }}>
          {t("about.hero.text")}
        </Typography>
        <Box sx={{ maxWidth: 520 }}>
          <BatchSearchBox demos />
        </Box>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("home.members")}{" "}
          <MuiLink
            component={Link}
            to={session ? "/app" : "/login"}
            sx={{ fontWeight: 600 }}
          >
            {session ? t("dashboard") : t("signIn")}
          </MuiLink>
        </Typography>
      </Box>
      {/* Stripes stand in until the team has a photo of the harvest. */}
      <Box
        sx={{
          position: "relative",
          width: "100%",
          height: { xs: 360, md: 520 },
          borderRadius: "20px",
          overflow: "hidden",
          bgcolor: "ui.photo",
          backgroundImage:
            "repeating-linear-gradient(135deg, rgba(255,255,255,.05) 0 2px, transparent 2px 14px)",
        }}
      >
        <ExampleBatch />
      </Box>
    </Box>
  );
}
