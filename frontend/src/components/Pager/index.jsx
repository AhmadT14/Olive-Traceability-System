import { t } from "../../i18n";
import { Box, Pagination, Typography } from "@mui/material";

// Under a usePagedList table: how many rows there are and which ones show,
// then the page numbers when there is more than one page.
export default function Pager({ list }) {
  if (!list.rows || list.total === 0) return null;
  const last = list.first + list.rows.length - 1;
  const several = list.pages > 1;
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
        px: 2.5,
        py: 1.5,
        borderTop: 1,
        borderColor: "ui.divider",
      }}
    >
      <Typography
        variant="body2"
        role="status"
        sx={{ color: "text.secondary" }}
      >
        {several
          ? t("app.pager.range", {
              first: list.first,
              last,
              total: list.total,
            })
          : t("app.pager.all", { total: list.total })}
      </Typography>
      {several && (
        <Pagination
          color="primary"
          count={list.pages}
          page={list.page + 1}
          onChange={(event, next) => list.goTo(next - 1)}
        />
      )}
    </Box>
  );
}
