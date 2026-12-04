import { Box } from "@mui/material";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

// The olive leaf and the site's name, linked to `to` (null for no link). `ink`
// takes the colors of the text around it. `shrink` drops the second word on the
// smallest phones, where the buttons next to it need the room.
export default function Brand({
  to = "/",
  size = 17,
  ink = false,
  shrink = false,
}) {
  const { t, i18n } = useTranslation();
  const arabic = i18n.dir() === "rtl";
  const link = to ? { component: Link, to } : { component: "span" };
  return (
    <Box
      {...link}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 1.25,
        fontSize: size,
        fontWeight: 700,
        whiteSpace: "nowrap",
        textDecoration: "none",
        color: ink ? "inherit" : "primary.dark",
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{
          width: "0.7em",
          height: "1.05em",
          borderRadius: "50%",
          bgcolor: ink ? "currentColor" : "primary.main",
          // Emotion's RTL plugin does not turn this one around.
          transform: `rotate(${arabic ? -30 : 30}deg)`,
        }}
      />
      <span>
        {t("brandName")}
        {t("brandSuffix") && (
          <Box
            component="span"
            sx={{
              fontWeight: 500,
              color: ink ? "inherit" : "primary.main",
              ...(shrink && {
                "@media (max-width: 374px)": { display: "none" },
              }),
            }}
          >
            {" "}
            {t("brandSuffix")}
          </Box>
        )}
      </span>
    </Box>
  );
}
