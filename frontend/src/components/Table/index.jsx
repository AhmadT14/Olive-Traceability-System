import { t } from "../../i18n";
import {
  Table as MuiTable,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import { srOnly } from "../../lib/srOnly";

// A table that fills a `flush` Card. `columns` is [{ key, label, render(row),
// align, hidden }]; a column without a label has a `hidden` one for screen
// readers.
export default function Table({
  columns,
  rows,
  emptyText = t("app.nothingYet"),
}) {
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
                    {col.render ? col.render(row) : row[col.key]}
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
