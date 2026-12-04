import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import Brand from "../../../components/Brand";
import { useTexts } from "../../../i18n/useTexts";
import { columns } from "./layout";
import { pageEdges } from "../pageEdges";

const head = { mb: 0.5, fontWeight: 600, color: "text.primary" };

export default function Footer() {
  const { t } = useTranslation();
  const texts = useTexts();
  return (
    <Box
      component="footer"
      sx={{ borderTop: 1, borderColor: "ui.border", bgcolor: "background.paper" }}
    >
      <Box
        sx={{
          ...pageEdges,
          display: "grid",
          gridTemplateColumns: columns(260),
          gap: 4,
          py: 5,
          fontSize: 14,
          color: "text.secondary",
        }}
      >
        <div>
          <Brand to={null} size={16} />
          <Box sx={{ mt: 1 }}>{t("about.footer.project")}</Box>
        </div>
        <div>
          <Box sx={head}>{t("about.footer.university")}</Box>
          <div>{t("about.footer.department")}</div>
          <div>{t("about.footer.supervisor")}</div>
        </div>
        <div>
          <Box sx={head}>{t("about.footer.team")}</Box>
          {texts("about.footer.people").map((person) => (
            <div key={person}>{person}</div>
          ))}
        </div>
      </Box>
    </Box>
  );
}
