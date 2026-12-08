import { useEffect, useMemo, useState } from "react";
import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { useTranslation } from "react-i18next";
import { prefixer } from "stylis";
import rtlPlugin from "stylis-plugin-rtl";
import { ColorModeContext } from "./colorModeContext";
import { createAppTheme } from "./theme";

const KEY = "zaytuna-theme";

// On an Arabic page the styles are flipped (margin-left becomes margin-right).
const ltrCache = createCache({ key: "mui" });
const rtlCache = createCache({
  key: "mui-rtl",
  stylisPlugins: [prefixer, rtlPlugin],
});

function savedMode() {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

// The MUI theme for the chosen color mode and the page's direction. Other
// tabs follow a change of mode.
export default function ColorModeProvider({ children }) {
  const { i18n } = useTranslation();
  const direction = i18n.dir();
  const [mode, setMode] = useState(savedMode);

  useEffect(() => {
    const follow = (event) => {
      if (event.key === KEY || event.key === null) setMode(savedMode());
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, []);

  const theme = useMemo(
    () => createAppTheme(mode, direction),
    [mode, direction],
  );
  const value = useMemo(
    () => ({
      mode,
      toggleMode: () => {
        const next = mode === "dark" ? "light" : "dark";
        setMode(next);
        try {
          localStorage.setItem(KEY, next);
        } catch {
          /* storage unavailable */
        }
      },
    }),
    [mode],
  );

  return (
    <ColorModeContext.Provider value={value}>
      <CacheProvider value={direction === "rtl" ? rtlCache : ltrCache}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {children}
        </ThemeProvider>
      </CacheProvider>
    </ColorModeContext.Provider>
  );
}
