import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import Badge from "../../../components/Badge";
import { useTexts } from "../../../i18n/useTexts";
import { FONT_MONO } from "../../../theme/fonts";
import { columns, list, section } from "./layout";
import { pageEdges } from "../pageEdges";
import { Title } from "./parts";

const TONES = {
  verified: "success",
  mismatch: "danger",
  incomplete: "warning",
};

function Step({ index, name, text }) {
  return (
    <Box
      component="li"
      sx={{
        display: "grid",
        gridTemplateColumns: "32px minmax(0, 1fr)",
        gap: 3,
        py: 2.5,
        borderTop: 1,
        borderColor: "ui.inkLine",
      }}
    >
      <Box
        aria-hidden
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 32,
          height: 32,
          border: 1,
          borderColor: "ui.accent",
          borderRadius: "50%",
          color: "ui.accent",
          fontFamily: FONT_MONO,
          fontSize: 14,
        }}
      >
        {index + 1}
      </Box>
      <div>
        <Typography sx={{ fontSize: 17, fontWeight: 600 }}>{name}</Typography>
        <Typography sx={{ fontSize: 15, color: "ui.inkMuted" }}>
          {text}
        </Typography>
      </div>
    </Box>
  );
}

export default function Verify() {
  const { t } = useTranslation();
  const texts = useTexts();
  return (
    <Box
      component="section"
      id="verify"
      sx={{ bgcolor: "ui.inkSection", color: "ui.inkText" }}
    >
      <Box
        sx={{
          ...pageEdges,
          ...section,
          display: "grid",
          gridTemplateColumns: columns(420),
          gap: 7,
        }}
      >
        <div>
          <Title eyebrow={t("about.verify.eyebrow")} gold>
            {t("about.verify.title")}
          </Title>
          <Typography sx={{ my: 2.5, fontSize: 17, color: "ui.inkMuted" }}>
            {t("about.verify.text")}
          </Typography>
          <Box sx={{ display: "grid", gap: 1.25 }}>
            {Object.entries(texts("about.verify.results")).map(
              ([key, [label, text]]) => (
                <Box
                  key={key}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "130px 1fr" },
                    alignItems: "center",
                    justifyItems: "start",
                    gap: 1.5,
                    px: 2,
                    py: 1.75,
                    borderRadius: "12px",
                    bgcolor: "ui.inkCard",
                    color: "ui.inkSoft",
                    fontSize: 15,
                  }}
                >
                  <Badge tone={TONES[key]}>{label}</Badge>
                  {text}
                </Box>
              ),
            )}
          </Box>
        </div>
        <div>
          <Box component="ol" sx={list}>
            {texts("about.verify.steps").map(([name, text], i) => (
              <Step key={name} index={i} name={name} text={text} />
            ))}
          </Box>
          <Box
            sx={{
              mt: 1,
              px: 2.25,
              py: 2,
              border: 1,
              borderColor: "ui.inkLine",
              borderRadius: "12px",
              fontSize: 14,
              color: "ui.inkMuted",
            }}
          >
            {t("about.verify.note")}
          </Box>
        </div>
      </Box>
    </Box>
  );
}
