import { Box, Typography } from "@mui/material";
import Card from "../Card";
import Page from "../Page";

// A page that only says something ("this batch is not waiting for you") and
// offers where to go next. The header props go to Page.
export default function MessagePage({ text, actions, children, ...header }) {
  return (
    <Page {...header}>
      <Card>
        {text && <Typography>{text}</Typography>}
        {children}
        {actions && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 2 }}>
            {actions}
          </Box>
        )}
      </Card>
    </Page>
  );
}
