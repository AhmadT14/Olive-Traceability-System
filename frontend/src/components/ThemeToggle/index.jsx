import { IconButton, Tooltip } from "@mui/material";
import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useColorMode } from "../../theme/colorModeContext";

// Switches between light and dark.
export default function ThemeToggle() {
  const { t } = useTranslation();
  const { mode, toggleMode } = useColorMode();
  const label = mode === "dark" ? t("lightMode") : t("darkMode");
  const Icon = mode === "dark" ? Sun : Moon;
  return (
    <Tooltip title={label}>
      <IconButton
        onClick={toggleMode}
        aria-label={label}
        size="small"
        sx={{ color: "text.secondary" }}
      >
        <Icon size={18} />
      </IconButton>
    </Tooltip>
  );
}
