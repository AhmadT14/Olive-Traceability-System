import { useState } from "react";
import { Box, Drawer, Link as MuiLink, Stack } from "@mui/material";
import { Menu } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";
import { ROLE_HOME, ROLE_LABELS } from "../../../auth/roles";
import { useAuth } from "../../../auth/useAuth";
import Badge from "../../../components/Badge";
import Brand from "../../../components/Brand";
import Button from "../../../components/Button";
import LoadBoundary from "../../../components/LoadBoundary";
import Sidebar from "../Sidebar";
import WalletNotices from "../WalletNotices";

// Every page behind sign in: the sidebar on the side, or behind a Menu button
// on narrow screens (under 900px).
export default function AppShell() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  // The menu belongs to the page it was opened on, so moving closes it.
  const [menuOn, setMenuOn] = useState(null);
  const role = session.activeRole;

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          md: "240px minmax(0, 1fr)",
        },
        minHeight: "100vh",
        alignContent: "start",
      }}
    >
      <MuiLink
        href="#main-content"
        sx={{
          position: "fixed",
          top: 8,
          left: 8,
          zIndex: "tooltip",
          px: 2,
          py: 1,
          borderRadius: "8px",
          bgcolor: "background.paper",
          transform: "translateY(-200%)",
          "&:focus": { transform: "none" },
        }}
      >
        Skip to content
      </MuiLink>
      <Box
        component="aside"
        sx={{
          display: { xs: "none", md: "block" },
          position: "sticky",
          top: 0,
          height: "100vh",
          overflowY: "auto",
          borderRight: 1,
          borderColor: "ui.border",
          bgcolor: "ui.sidebar",
        }}
      >
        <Sidebar />
      </Box>
      <Box
        component="header"
        sx={{
          display: { xs: "flex", md: "none" },
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          position: "sticky",
          top: 0,
          zIndex: "appBar",
          px: 2,
          py: 1.25,
          borderBottom: 1,
          borderColor: "ui.border",
          bgcolor: "ui.sidebar",
        }}
      >
        <Button
          variant="secondary"
          size="small"
          startIcon={<Menu size={16} />}
          onClick={() => setMenuOn(pathname)}
        >
          Menu
        </Button>
        <Brand to={ROLE_HOME[role]} size={15} />
        <Badge tone="success">{ROLE_LABELS[role] || role}</Badge>
      </Box>
      <Drawer
        open={menuOn === pathname}
        onClose={() => setMenuOn(null)}
        slotProps={{ paper: { sx: { width: 280, bgcolor: "ui.sidebar" } } }}
      >
        <Sidebar />
      </Drawer>
      <Box
        component="main"
        id="main-content"
        tabIndex={-1}
        sx={{
          minWidth: 0,
          px: { xs: 2, md: 5 },
          pt: { xs: 2, md: 4.5 },
          pb: { xs: 6, md: 8 },
          "&:focus": { outline: "none" },
        }}
      >
        <Stack spacing={3} sx={{ maxWidth: 1120, mx: "auto" }}>
          <WalletNotices />
          {/* The key clears a failed load when the user moves to another
              page. */}
          <LoadBoundary key={pathname}>
            <Outlet />
          </LoadBoundary>
        </Stack>
      </Box>
    </Box>
  );
}
