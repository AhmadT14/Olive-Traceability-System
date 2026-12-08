import { Box, Paper } from "@mui/material";
import { useTranslation } from "react-i18next";
import Button from "../../../components/Button";
import { useTexts } from "../../../i18n/useTexts";
import { section } from "./layout";
import { pageEdges } from "../pageEdges";
import { Title } from "./parts";

export default function Roles() {
  const { t } = useTranslation();
  const texts = useTexts();
  return (
    <Box
      component="section"
      id="roles"
      sx={{ ...pageEdges, ...section, display: "grid", gap: 5 }}
    >
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 3,
        }}
      >
        <Box sx={{ maxWidth: 640 }}>
          <Title eyebrow={t("about.nav.roles")}>{t("about.roles.title")}</Title>
        </Box>
        <Button variant="secondary" to="/login">
          {t("about.roles.signIn")}
        </Button>
      </Box>
      <Paper
        variant="outlined"
        component="dl"
        sx={{
          display: "grid",
          // Nine cells, so three columns leave no hole.
          gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
          gap: "1px",
          m: 0,
          overflow: "hidden",
          bgcolor: "ui.border",
        }}
      >
        {texts("about.roles.list").map(([name, does], i) => {
          // The consumer, whom the rest is for, stands out.
          const first = i === 0;
          return (
            <Box
              key={name}
              sx={{
                p: 2.75,
                bgcolor: first ? "primary.main" : "background.paper",
                color: first ? "primary.contrastText" : "text.primary",
              }}
            >
              <Box component="dt" sx={{ fontSize: 17, fontWeight: 600 }}>
                {name}
              </Box>
              <Box
                component="dd"
                sx={{
                  m: 0,
                  mt: 0.75,
                  fontSize: 14,
                  color: first ? "inherit" : "text.secondary",
                }}
              >
                {does}
              </Box>
            </Box>
          );
        })}
      </Paper>
    </Box>
  );
}
