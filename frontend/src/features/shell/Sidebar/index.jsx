import { t } from "../../../i18n";
import { Box, Typography } from "@mui/material";
import { NavLink } from "react-router-dom";
import {
  ROLE_HOME,
  ROLE_LABELS,
  ROLE_NAV,
  sharedNav,
} from "../../../auth/roles";
import { useAuth } from "../../../auth/useAuth";
import Brand from "../../../components/Brand";
import ThemeToggle from "../../../components/ThemeToggle";
import { FONT_MONO } from "../../../theme/fonts";
import AccountMenu from "../AccountMenu";
import { useNavCounts } from "../useNavCounts";

function NavGroup({ label, links, counts }) {
  return (
    <Box>
      <Typography
        id={`nav-${label}`}
        sx={{
          px: 1.5,
          mb: 0.75,
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "ui.faintText",
        }}
      >
        {label}
      </Typography>
      <Box
        component="ul"
        aria-labelledby={`nav-${label}`}
        sx={{ display: "grid", gap: 0.25, m: 0, p: 0, listStyle: "none" }}
      >
        {links.map((link) => {
          const count = link.badge ? counts[link.badge] : 0;
          return (
            <li key={link.path}>
              <Box
                component={NavLink}
                to={link.path}
                end
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  px: 1.5,
                  py: 1.125,
                  borderRadius: "8px",
                  color: "text.primary",
                  fontSize: 15,
                  textDecoration: "none",
                  "&:hover": { bgcolor: "ui.divider" },
                  "&.active": {
                    bgcolor: "background.paper",
                    boxShadow: "0 1px 2px rgba(34,37,28,.08)",
                    fontWeight: 600,
                  },
                }}
              >
                {link.label}
                {count > 0 && (
                  <Box
                    component="span"
                    sx={{
                      minWidth: 20,
                      px: 0.75,
                      borderRadius: 999,
                      bgcolor: "ui.accent",
                      color: "ui.onAccent",
                      fontFamily: FONT_MONO,
                      fontSize: 12,
                      lineHeight: "20px",
                      textAlign: "center",
                    }}
                  >
                    {count}
                  </Box>
                )}
              </Box>
            </li>
          );
        })}
      </Box>
    </Box>
  );
}

// The role's links and the shared ones. They scroll on a short screen, and the
// account stays at the bottom.
export default function Sidebar() {
  const { session } = useAuth();
  const role = session.activeRole;
  const counts = useNavCounts(role);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: 34,
          pl: 3,
          pr: 2,
          pt: 2.5,
          pb: 1.5,
        }}
      >
        <Brand to={ROLE_HOME[role]} size={16} />
        {/* On narrow screens it is in the bar at the top of the page. */}
        <Box sx={{ display: { xs: "none", md: "block" } }}>
          <ThemeToggle />
        </Box>
      </Box>
      <Box
        component="nav"
        aria-label={t("app.mainNav")}
        sx={{
          display: "grid",
          alignContent: "start",
          gap: 2.5,
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          px: 2,
          py: 1,
        }}
      >
        <NavGroup
          label={ROLE_LABELS[role] || role}
          links={ROLE_NAV[role]}
          counts={counts}
        />
        <NavGroup
          label={t("app.general")}
          links={sharedNav(role)}
          counts={counts}
        />
      </Box>
      <Box sx={{ p: 1, borderTop: 1, borderColor: "ui.border" }}>
        <AccountMenu />
      </Box>
    </Box>
  );
}
