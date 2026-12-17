import { useTranslation } from "react-i18next";
import { t } from "../../../i18n";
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
  Languages,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { resetMockData, USE_MOCKS } from "../../../api";
import { ROLE_HOME, ROLE_LABELS } from "../../../auth/roles";
import { useAuth } from "../../../auth/useAuth";
import { useToast } from "../../../components/Toast/useToast";
import { useMyProfile } from "../../../hooks/useParticipant";
import { FONT_MONO } from "../../../theme/fonts";
import { shortAddress } from "../../../utils/format";

// Mock mode only: back to the demo batches, in every tab.
function resetMocks() {
  if (!window.confirm(t("account.resetConfirm"))) return;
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
  const { i18n } = useTranslation();
  const id = useId();
  const [anchor, setAnchor] = useState(null);
  const open = Boolean(anchor);
  const role = session.activeRole;
  const me = useMyProfile(session);
  const name =
    (me.data && me.data.name) ||
    (role === "admin"
      ? t("account.admin")
      : me.loading
        ? "..."
        : t("account.noName"));

  const close = () => setAnchor(null);
  const closeThen = (action) => () => {
    close();
    action();
  };

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(session.address);
      toast.show(t("account.copied"), "success");
    } catch {
      toast.show(t("account.copyFailed"), "warning");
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
            // Two lines, so a facility name shows in full; only a very long
            // one ends with "...".
            overflow: "hidden",
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
            overflowWrap: "anywhere",
            lineHeight: 1.3,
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
            {t("account.activeRole")}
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
          <ListItemText>{t("account.settings")}</ListItemText>
        </MenuItem>
        <MenuItem
          lang={t("switchLanguage")}
          onClick={closeThen(() => i18n.changeLanguage(t("switchLanguage")))}
        >
          <ListItemIcon>
            <Languages size={16} />
          </ListItemIcon>
          <ListItemText>{t("switchTo")}</ListItemText>
        </MenuItem>
        <MenuItem title={session.address} onClick={closeThen(copyAddress)}>
          <ListItemIcon>
            <Copy size={16} />
          </ListItemIcon>
          <ListItemText
            secondary={shortAddress(session.address)}
            slotProps={{ secondary: { sx: { fontFamily: FONT_MONO } } }}
          >
            {t("account.copyAddress")}
          </ListItemText>
        </MenuItem>
        {USE_MOCKS && (
          <MenuItem onClick={closeThen(resetMocks)}>
            <ListItemIcon>
              <RotateCcw size={16} />
            </ListItemIcon>
            <ListItemText>{t("account.resetMock")}</ListItemText>
          </MenuItem>
        )}
        <Divider />
        <MenuItem onClick={closeThen(signOut)}>
          <ListItemIcon>
            <LogOut size={16} />
          </ListItemIcon>
          <ListItemText>{t("account.signOut")}</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}
