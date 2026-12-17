import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useTexts } from "../../../i18n/useTexts";
import { columns, list, section } from "./layout";
import { pageEdges } from "../pageEdges";
import { Count, Title } from "./parts";

export default function Problem() {
  const { t } = useTranslation();
  const texts = useTexts();
  return (
    <Box
      component="section"
      id="problem"
      sx={{
        borderTop: 1,
        borderBottom: 1,
        borderColor: "ui.border",
        bgcolor: "background.paper",
      }}
    >
      <Box
        sx={{
          ...pageEdges,
          ...section,
          display: "grid",
          gridTemplateColumns: columns(340),
          gap: 6,
        }}
      >
        <Title eyebrow={t("about.nav.problem")}>
          {t("about.problem.title")}
        </Title>
        <div>
          <Box component="ol" sx={list}>
            {texts("about.problem.items").map((text, i) => (
              <Box
                component="li"
                key={text}
                sx={{
                  display: "grid",
                  gridTemplateColumns: "40px minmax(0, 1fr)",
                  alignItems: "baseline",
                  gap: 1.5,
                  py: 2.25,
                  borderTop: 1,
                  borderColor: "ui.border",
                  fontSize: 18,
                }}
              >
                <Count index={i} />
                {text}
              </Box>
            ))}
          </Box>
          <Box
            sx={{
              mt: 2,
              px: 2.5,
              py: 2.25,
              borderRadius: "12px",
              bgcolor: "ui.warningBg",
              color: "ui.warningInk",
            }}
          >
            {t("about.problem.note")}
          </Box>
        </div>
      </Box>
    </Box>
  );
}
