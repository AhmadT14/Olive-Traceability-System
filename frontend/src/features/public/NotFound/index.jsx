import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import Button from "../../../components/Button";
import CenterPage from "../CenterPage";

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <CenterPage>
      <Box sx={{ textAlign: "center" }}>
        <Typography variant="mono" sx={{ color: "ui.faintText" }}>
          404
        </Typography>
        <Typography variant="h1" sx={{ my: 1.5, fontSize: "3rem" }}>
          {t("notFound.title")}
        </Typography>
        <Typography sx={{ mb: 3, color: "text.secondary" }}>
          {t("notFound.text")}
        </Typography>
        <Button to="/">{t("notFound.home")}</Button>
      </Box>
    </CenterPage>
  );
}
