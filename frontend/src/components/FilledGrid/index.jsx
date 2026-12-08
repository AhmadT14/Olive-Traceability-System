import { Children } from "react";
import { Box } from "@mui/material";
import { filledRows } from "./rows";

// Cells in rows that always fill the width: where they do not fit in one row,
// the rows get nearly the same number of cells and the cells of a shorter row
// are wider. `min` is the least width of a cell in px, `minPair` that of two
// cells side by side on a phone, and `gap` is in px. The other props go to the
// grid itself. Every child must be one element of the same tag.
export default function FilledGrid({
  min,
  minPair = min,
  gap = 0,
  children,
  sx,
  ...rest
}) {
  const count = Children.toArray(children).length;
  const widthOf = (columns) =>
    columns * (columns === 2 ? minPair : min) + (columns - 1) * gap;
  // One range of widths per number of columns, so only one set applies.
  const steps = {};
  for (let columns = 2; columns <= count; columns += 1) {
    const below =
      columns < count ? ` and (width < ${widthOf(columns + 1)}px)` : "";
    steps[`@container (width >= ${widthOf(columns)}px)${below}`] = filledRows(
      count,
      columns,
    );
  }
  return (
    <Box sx={{ containerType: "inline-size" }}>
      <Box
        {...rest}
        sx={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: `${gap}px`,
          ...sx,
          ...steps,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
