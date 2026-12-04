import { Box, Paper, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useTexts } from "../../../i18n/useTexts";
import { columns, list, section } from "./layout";
import { pageEdges } from "../pageEdges";
import { Count, Title } from "./parts";

export default function How() {
  const { t } = useTranslation();
  const texts = useTexts();
  return (
    <Box
      component="section"
      id="how"
      sx={{ ...pageEdges, ...section, display: "grid", gap: 6 }}
    >
      <Box sx={{ maxWidth: 680 }}>
        <Title eyebrow={t("about.nav.how")}>{t("about.how.title")}</Title>
        <Typography sx={{ mt: 2, fontSize: 18, color: "text.secondary" }}>
          {t("about.how.text")}
        </Typography>
      </Box>
      <Box
        component="ol"
        sx={{
          ...list,
          display: "grid",
          gridTemplateColumns: columns(160),
          gap: 1.5,
        }}
      >
        {texts("about.how.stages").map(([name, does], i) => (
          <Paper
            variant="outlined"
            component="li"
            key={name}
            sx={{ display: "grid", alignContent: "start", gap: 1.25, p: 2.5 }}
          >
            <Count index={i} />
            <Typography component="h3" sx={{ fontSize: 19, fontWeight: 600 }}>
              {name}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {does}
            </Typography>
          </Paper>
        ))}
      </Box>
      <Box sx={{ p: 3.5, borderRadius: "16px", bgcolor: "ui.divider" }}>
        <Typography variant="h3" sx={{ mb: 2, fontSize: 17 }}>
          {t("about.how.legTitle")}
        </Typography>
        <Box
          component="ol"
          sx={{
            ...list,
            display: "grid",
            gridTemplateColumns: columns(180),
            gap: 2,
          }}
        >
          {texts("about.how.steps").map(([name, does], i) => (
            <Box
              component="li"
              key={name}
              sx={{ pt: 1.5, borderTop: 2, borderColor: "primary.main" }}
            >
              <Typography sx={{ fontWeight: 600 }}>
                {i + 1}. {name}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {does}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
