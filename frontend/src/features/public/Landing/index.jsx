import { Box, Link as MuiLink } from "@mui/material";
import { useTranslation } from "react-i18next";
import PublicHeader from "../PublicHeader";
import Footer from "./Footer";
import Hero from "./Hero";
import How from "./How";
import Problem from "./Problem";
import Roles from "./Roles";
import Verify from "./Verify";

const SECTIONS = ["problem", "how", "verify", "roles"];

// The site's first page: the batch code search, then what the system is for, how it works and who uses it.
export default function Landing() {
  const { t } = useTranslation();
  return (
    <>
      <PublicHeader
        sticky
        link="trace"
        nav={
          <Box
            component="nav"
            aria-label={t("about.nav.how")}
            sx={{ display: { xs: "none", lg: "flex" }, gap: 3, fontSize: 15 }}
          >
            {SECTIONS.map((id) => (
              <MuiLink
                key={id}
                href={`#${id}`}
                underline="hover"
                color="text.primary"
              >
                {t(`about.nav.${id}`)}
              </MuiLink>
            ))}
          </Box>
        }
      />
      <Box component="main" sx={{ "& section[id]": { scrollMarginTop: 64 } }}>
        <Hero />
        <Problem />
        <How />
        <Verify />
        <Roles />
      </Box>
      <Footer />
    </>
  );
}
