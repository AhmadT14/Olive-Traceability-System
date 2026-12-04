import { useId, useState } from "react";
import {
  Avatar,
  Box,
  ButtonBase,
  Divider,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
} from "@mui/material";
import {
  Check,
  ChevronUp,
  Copy,
  LogOut,
  RotateCcw,
  Settings,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { resetMockData, USE_MOCKS } from "../../../api";
import { ROLE_HOME, ROLE_LABELS } from "../../../auth/roles";
import { useAuth } from "../../../auth/useAuth";
import { useToast } from "../../../components/Toast/useToast";
import { useParticipant } from "../../../hooks/useParticipant";
import { FONT_MONO } from "../../../theme/fonts";
import { shortAddress } from "../../../utils/format";

// Mock mode only: back to the demo batches, in every tab.
function resetMocks() {
  if (!window.confirm("Delete every batch made in mock mode?")) return;
  resetMockData();
  window.location.reload();
}

// The signed-in user's name at the bottom of the sidebar. It opens a menu with
// the settings, the wallet address, the user's other roles and sign out.
export default function AccountMenu() {
  const { session, switchRole, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const id = useId();
  const [anchor, setAnchor] = useState(null);
  const open = Boolean(anchor);
  const role = session.activeRole;
  const me = useParticipant(session.address);
  const name =
    (me.data && me.data.name) ||
    (role === "admin" ? "Admin" : me.loading ? "..." : "No name saved");

  const close = () => setAnchor(null);
  const closeThen = (action) => () => {
    close();
    action();
  };

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(session.address);
      toast.show("Wallet address copied.", "success");
    } catch {
      toast.show("The browser did not allow copying.", "warning");
    }
  }

  function changeRole(next) {
    if (next === role) return;
    switchRole(next);
    navigate(ROLE_HOME[next]);
  }

  return (
    <>
      <ButtonBase
        id={`${id}-button`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{
          justifyContent: "flex-start",
          gap: 1.25,
          width: "100%",
          p: 1,
          borderRadius: "10px",
          textAlign: "start",
          bgcolor: open ? "ui.divider" : "transparent",
          "&:hover": { bgcolor: "ui.divider" },
        }}
      >
        <Avatar
          aria-hidden
          sx={{
            width: 32,
            height: 32,
            bgcolor: "primary.main",
            color: "primary.contrastText",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {/^\p{L}/u.test(name) ? [...name][0].toUpperCase() : "?"}
        </Avatar>
        <Box
          component="span"
          title={name}
          sx={{
            flex: 1,
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {name}
        </Box>
        <Box
          component={ChevronUp}
          size={16}
          aria-hidden
          sx={{
            flexShrink: 0,
            color: "ui.faintText",
            transition: "transform .15s",
            transform: open ? "rotate(180deg)" : "none",
          }}
        />
      </ButtonBase>
      <Menu
        id={`${id}-menu`}
        anchorEl={anchor}
        open={open}
        onClose={close}
        marginThreshold={8}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{
          list: { "aria-labelledby": `${id}-button`, dense: true },
          paper: {
            variant: "outlined",
            sx: {
              width: anchor ? anchor.offsetWidth : undefined,
              mt: -1,
              borderRadius: "12px",
              boxShadow: 4,
            },
          },
        }}
      >
        {session.roles.length > 1 && [
          <ListSubheader
            key="roles"
            role="presentation"
            sx={{ bgcolor: "transparent", lineHeight: "32px", fontSize: 12 }}
          >
            Active role
          </ListSubheader>,
          ...session.roles.map((r) => (
            <MenuItem
              key={r}
              role="menuitemradio"
              aria-checked={r === role}
              onClick={closeThen(() => changeRole(r))}
            >
              <ListItemIcon>{r === role && <Check size={16} />}</ListItemIcon>
              <ListItemText>{ROLE_LABELS[r] || r}</ListItemText>
            </MenuItem>
          )),
          <Divider key="line" />,
        ]}
        <MenuItem
          component={Link}
          to="/settings"
          selected={pathname === "/settings"}
          onClick={close}
        >
          <ListItemIcon>
            <Settings size={16} />
          </ListItemIcon>
          <ListItemText>Settings</ListItemText>
        </MenuItem>
        <MenuItem title={session.address} onClick={closeThen(copyAddress)}>
          <ListItemIcon>
            <Copy size={16} />
          </ListItemIcon>
          <ListItemText
            secondary={shortAddress(session.address)}
            slotProps={{ secondary: { sx: { fontFamily: FONT_MONO } } }}
          >
            Copy wallet address
          </ListItemText>
        </MenuItem>
        {USE_MOCKS && (
          <MenuItem onClick={closeThen(resetMocks)}>
            <ListItemIcon>
              <RotateCcw size={16} />
            </ListItemIcon>
            <ListItemText>Reset mock</ListItemText>
          </MenuItem>
        )}
        <Divider />
        <MenuItem onClick={closeThen(signOut)}>
          <ListItemIcon>
            <LogOut size={16} />
          </ListItemIcon>
          <ListItemText>Sign out</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}
