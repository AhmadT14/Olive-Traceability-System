import { createTheme } from "@mui/material/styles";
import { COLORS } from "./colors";
import { FONT_BODY, FONT_DISPLAY, FONT_MONO } from "./fonts";

// The look of the design as a MUI theme. Besides MUI's own palette, the raw
// design colors are under `palette.ui`. Extra text variants: "display" (serif
// titles) and "mono" (batch IDs, wallets, hashes).
export function createAppTheme(mode, direction = "ltr") {
  const c = COLORS[mode];
  const rtl = direction === "rtl";
  const focus = { outline: `2px solid ${c.primaryDark}`, outlineOffset: 2 };
  const display = (fontSize, lineHeight) => ({
    fontFamily: FONT_DISPLAY,
    fontWeight: rtl ? 600 : 500,
    fontSize,
    // Arabic letters need more height, and no spacing between them.
    lineHeight: rtl ? 1.35 : lineHeight,
    letterSpacing: rtl ? 0 : "-0.01em",
  });

  return createTheme({
    direction,
    palette: {
      mode,
      primary: {
        main: c.primary,
        dark: c.primaryDark,
        contrastText: c.surface,
      },
      secondary: { main: c.accent, contrastText: c.onAccent },
      success: { main: c.success, contrastText: c.surface },
      warning: { main: c.warning, contrastText: c.surface },
      error: { main: c.danger, contrastText: c.surface },
      background: { default: c.bg, paper: c.surface },
      text: { primary: c.text, secondary: c.muted },
      divider: c.border,
      ui: c,
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: FONT_BODY,
      h1: display("2.5rem", 1.1),
      h2: { fontSize: "1rem", fontWeight: 600, lineHeight: 1.5 },
      h3: { fontSize: "1rem", fontWeight: 600, lineHeight: 1.5 },
      display: display("1.875rem", 1.15),
      body1: { fontSize: "1rem", lineHeight: 1.5 },
      body2: { fontSize: "0.875rem", lineHeight: 1.5 },
      button: { textTransform: "none", fontWeight: 600, fontSize: "0.9375rem" },
      overline: {
        display: "block",
        fontSize: "0.75rem",
        fontWeight: 600,
        lineHeight: 1.5,
        letterSpacing: rtl ? 0 : "0.12em",
        textTransform: "uppercase",
        color: c.primary,
      },
      mono: { fontFamily: FONT_MONO, fontWeight: 500 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          // Always there, so short and long pages have the same width.
          html: { overflowY: "scroll", colorScheme: mode },
          a: { color: c.primary },
          ":focus-visible": focus,
          // Letter spacing breaks the joins between Arabic letters.
          '[dir="rtl"] *': { letterSpacing: "normal" },
        },
      },
      MuiTypography: {
        defaultProps: {
          variantMapping: { display: "h2", mono: "span", overline: "p" },
        },
      },
      MuiButtonBase: {
        defaultProps: { disableRipple: true },
        styleOverrides: { root: { "&.Mui-focusVisible": focus } },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: 10,
            padding: "9px 18px",
            lineHeight: 1.5,
            variants: [
              {
                props: { variant: "outlined" },
                style: {
                  backgroundColor: c.surface,
                  borderColor: c.control,
                  color: c.text,
                  "&:hover": {
                    borderColor: c.primary,
                    backgroundColor: c.surface,
                  },
                },
              },
              {
                props: { variant: "outlined", color: "error" },
                style: { borderColor: c.danger, color: c.danger },
              },
              {
                props: { variant: "contained" },
                style: { border: "1px solid transparent" },
              },
              {
                props: { size: "small" },
                style: {
                  borderRadius: 8,
                  padding: "5px 12px",
                  fontSize: "0.8125rem",
                },
              },
            ],
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundImage: "none",
            variants: [
              {
                props: { variant: "outlined" },
                style: { borderColor: c.border, borderRadius: 14 },
              },
            ],
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            backgroundColor: c.surface,
            "&.Mui-disabled, &.Mui-readOnly": { backgroundColor: c.sidebar },
            "&.MuiInputBase-multiline": { padding: 0 },
          },
          notchedOutline: { borderColor: c.faint },
          input: { padding: "10px 12px", height: "1.5em", lineHeight: 1.5 },
        },
      },
      MuiFormLabel: {
        styleOverrides: {
          root: {
            color: c.text,
            fontSize: "0.875rem",
            fontWeight: 600,
            "&.Mui-focused, &.Mui-error, &.Mui-disabled": { color: c.text },
          },
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: { marginInline: 0, fontSize: "0.8125rem" },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            padding: "13px 20px",
            borderBottom: 0,
            borderTop: `1px solid ${c.divider}`,
            fontSize: "0.875rem",
          },
          head: {
            padding: "10px 20px",
            borderTop: 0,
            color: c.faintText,
            fontSize: "0.75rem",
            fontWeight: 600,
            letterSpacing: rtl ? 0 : "0.06em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            "&.MuiTableRow-hover:hover": { backgroundColor: c.rowHover },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            height: "auto",
            borderRadius: 999,
            fontSize: "0.8125rem",
            fontWeight: 600,
          },
          label: { padding: "3px 10px", lineHeight: 1.5 },
        },
      },
      MuiAlert: {
        defaultProps: { icon: false },
        styleOverrides: {
          root: {
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            padding: "14px 18px",
            borderRadius: 12,
            fontSize: "0.9375rem",
            variants: [
              ["success", c.successBg, c.success],
              ["warning", c.warningBg, c.warningInk],
              ["error", c.dangerBg, c.danger],
              ["info", c.divider, c.text],
            ].map(([severity, backgroundColor, color]) => ({
              props: { severity },
              style: { backgroundColor, color },
            })),
          },
          message: { flex: "1 1 16rem", minWidth: 0, padding: 0 },
          action: { padding: 0, margin: 0 },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: c.inkSection,
            color: c.inkText,
            fontSize: "0.8125rem",
            overflowWrap: "anywhere",
          },
        },
      },
      MuiPaginationItem: {
        styleOverrides: { root: { borderRadius: 8, fontWeight: 600 } },
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 14 } } },
    },
  });
}
