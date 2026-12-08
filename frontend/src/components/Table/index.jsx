import { t } from "../../i18n";
import {
  Box,
  Table as MuiTable,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  useMediaQuery,
} from "@mui/material";
import { srOnly } from "../../lib/srOnly";

const cellOf = (col, row) => (col.render ? col.render(row) : row[col.key]);

// On a phone each row is a small card: the first column as its title, the
// labelled columns as label and value, and the columns without a label (the
// actions) at the bottom, so nothing hides past the edge of the screen.
function RowCards({ columns, rows, emptyText }) {
  const [first, ...rest] = columns;
  const labelled = rest.filter((col) => col.label);
  const actions = rest.filter((col) => !col.label);
  if (rows.length === 0) {
    return (
      <Box sx={{ py: 4, px: 2, textAlign: "center", color: "text.secondary" }}>
        {emptyText}
      </Box>
    );
  }
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
      {rows.map((row, i) => (
        <Box
          component="li"
          key={row.id ?? i}
          sx={{
            px: 2,
            py: 1.5,
            borderTop: i === 0 ? 0 : 1,
            borderColor: "ui.divider",
            display: "grid",
            gap: 1,
          }}
        >
          <Box sx={{ fontWeight: 600 }}>{cellOf(first, row)}</Box>
          {labelled.length > 0 && (
            <Box
              component="dl"
              sx={{
                m: 0,
                display: "grid",
                gridTemplateColumns: "minmax(90px, auto) 1fr",
                columnGap: 1.5,
                rowGap: 0.5,
                fontSize: 14,
                "& dt": { color: "text.secondary" },
                "& dd": { m: 0, minWidth: 0, overflowWrap: "anywhere" },
              }}
            >
              {labelled.map((col) => (
                <Box key={col.key} sx={{ display: "contents" }}>
                  <dt>{col.label}</dt>
                  <dd>{cellOf(col, row)}</dd>
                </Box>
              ))}
            </Box>
          )}
          {actions.map((col) => (
            <Box
              key={col.key}
              sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}
            >
              {cellOf(col, row)}
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  );
}

// A table that fills a `flush` Card. `columns` is [{ key, label, render(row),
// align, hidden }]; a column without a label has a `hidden` one for screen
// readers. On a phone the rows become cards (RowCards).
export default function Table({
  columns,
  rows,
  emptyText = t("app.nothingYet"),
}) {
  const phone = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  if (phone) {
    return <RowCards columns={columns} rows={rows} emptyText={emptyText} />;
  }
  return (
    // Focusable so a wide table can be scrolled with the arrow keys.
    <TableContainer
      tabIndex={0}
      // Relative, so hidden header texts scroll with the table.
      sx={{ position: "relative", borderRadius: "0 0 14px 14px" }}
    >
      <MuiTable>
        <TableHead>
          <TableRow>
            {columns.map((col) => (
              <TableCell key={col.key} align={col.align}>
                {col.label || <span style={srOnly}>{col.hidden}</span>}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                align="center"
                sx={{ py: 4, color: "text.secondary" }}
              >
                {emptyText}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, i) => (
              <TableRow key={row.id ?? i} hover>
                {columns.map((col, at) => (
                  <TableCell
                    key={col.key}
                    align={col.align}
                    sx={at === 0 ? { whiteSpace: "nowrap" } : undefined}
                  >
                    {cellOf(col, row)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </MuiTable>
    </TableContainer>
  );
}
