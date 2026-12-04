import { IconButton, Tooltip } from "@mui/material";
import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useColorMode } from "../../theme/colorModeContext";
import Button from "../Button";

// Light or dark. `wide` is the button with words in the sidebar.
export default function ThemeToggle({ wide = false }) {
  const { t } = useTranslation();
  const { mode, toggleMode } = useColorMode();
  const label = mode === "dark" ? t("lightMode") : t("darkMode");
  const Icon = mode === "dark" ? Sun : Moon;
  if (wide) {
    return (
      <Button
        variant="secondary"
        size="small"
        fullWidth
        startIcon={<Icon size={14} />}
        onClick={toggleMode}
      >
        {label}
      </Button>
    );
  }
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
