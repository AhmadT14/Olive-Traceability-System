import { Box, Paper, Typography } from "@mui/material";
import { NavLink, useNavigate } from "react-router-dom";
import { resetMockData, USE_MOCKS } from "../../../api";
import {
  ROLE_HOME,
  ROLE_LABELS,
  ROLE_NAV,
  sharedNav,
} from "../../../auth/roles";
import { useAuth } from "../../../auth/useAuth";
import { useParticipant } from "../../../hooks/useParticipant";
import Badge from "../../../components/Badge";
import Brand from "../../../components/Brand";
import Button from "../../../components/Button";
import ThemeToggle from "../../../components/ThemeToggle";
import { SelectInput } from "../../../components/form";
import { FONT_MONO } from "../../../theme/fonts";
import { shortAddress } from "../../../utils/format";
import { useNavCounts } from "../useNavCounts";

// Mock mode only: back to the demo batches, in every tab.
function resetMocks() {
  if (!window.confirm("Delete every batch made in mock mode?")) return;
  resetMockData();
  window.location.reload();
}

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

// The role's links, the shared ones and the account.
export default function Sidebar() {
  const { session, switchRole, signOut } = useAuth();
  const navigate = useNavigate();
  const role = session.activeRole;
  const counts = useNavCounts(role);
  const me = useParticipant(session.address);
  const name =
    (me.data && me.data.name) ||
    (role === "admin" ? "Admin" : me.loading ? "..." : "No name saved");

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 3,
        minHeight: "100%",
        px: 2,
        py: 3,
      }}
    >
      <Box sx={{ px: 1 }}>
        <Brand to={ROLE_HOME[role]} size={16} />
      </Box>
      {session.roles.length > 1 && (
        <SelectInput
          id="active-role"
          label="Active role"
          value={role}
          onChange={(next) => {
            switchRole(next);
            navigate(ROLE_HOME[next]);
          }}
          options={session.roles.map((r) => ({
            value: r,
            label: ROLE_LABELS[r] || r,
          }))}
        />
      )}
      <Box component="nav" aria-label="Main" sx={{ display: "grid", gap: 2.5 }}>
        <NavGroup
          label={ROLE_LABELS[role] || role}
          links={ROLE_NAV[role]}
          counts={counts}
        />
        <NavGroup label="General" links={sharedNav(role)} counts={counts} />
      </Box>
      <Paper
        variant="outlined"
        sx={{ display: "grid", gap: 1.25, mt: "auto", p: 1.75 }}
      >
        <div>
          <Typography
            sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}
          >
            {name}
          </Typography>
          <Typography
            variant="mono"
            title={session.address}
            sx={{ fontSize: 12, color: "ui.faintText" }}
          >
            {shortAddress(session.address)}
          </Typography>
        </div>
        <div>
          <Badge tone="success">{ROLE_LABELS[role] || role}</Badge>
        </div>
        <ThemeToggle wide />
        <Box sx={{ display: "flex", gap: 0.75 }}>
          {USE_MOCKS && (
            <Button
              variant="secondary"
              size="small"
              fullWidth
              onClick={resetMocks}
            >
              Reset mock
            </Button>
          )}
          <Button variant="secondary" size="small" fullWidth onClick={signOut}>
            Sign out
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
