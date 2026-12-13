import { Box, Link as MuiLink, Typography } from "@mui/material";
import i18n from "../../i18n";
import { Link } from "react-router-dom";

// Top of a page: an optional back link ({ to, label }), a small line above
// the title (`eyebrow`), the title, the intro
// and the page's buttons (`actions`).
export default function PageHeader({ title, eyebrow, intro, back, actions }) {
  return (
    <Box component="header">
      {back && (
        <MuiLink
          component={Link}
          to={back.to}
          underline="hover"
          sx={{
            display: "inline-block",
            mb: 1.5,
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          <span aria-hidden>{i18n.dir() === "rtl" ? "→" : "←"} </span>
          {back.label}
        </MuiLink>
      )}
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          {eyebrow && <Typography variant="overline">{eyebrow}</Typography>}
          <Typography
            variant="h1"
            sx={{
              fontSize: { xs: "2rem", md: "2.5rem" },
              overflowWrap: "anywhere",
            }}
          >
            {title}
          </Typography>
          {intro && (
            <Typography
              sx={{
                mt: 1,
                maxWidth: 680,
                fontSize: 15,
                color: "text.secondary",
              }}
            >
              {intro}
            </Typography>
          )}
        </Box>
        {actions && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {actions}
          </Box>
        )}
      </Box>
    </Box>
  );
}
