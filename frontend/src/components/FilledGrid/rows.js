// How many cells each row gets when `count` cells stand in at most `columns`
// columns. The rows differ by one cell at most, the longer ones first: 5 cells
// in 4 columns are [3, 2], not [4, 1].
export function rowSizes(count, columns) {
  const rows = Math.ceil(count / columns);
  const short = Math.floor(count / rows);
  const longer = count % rows;
  return Array.from({ length: rows }, (_, i) => short + (i < longer ? 1 : 0));
}

// The grid styles for that: every row fills the whole width, so there is never
// an empty cell.
export function filledRows(count, columns) {
  const sizes = rowSizes(count, columns);
  const long = sizes[0];
  const short = sizes[sizes.length - 1];
  // Tracks both kinds of row can be divided into. They differ by one, so the
  // product is the smallest.
  const tracks = long === short ? long : long * short;
  const inLongRows = sizes.filter((size) => size === long).length * long;
  return {
    gridTemplateColumns: `repeat(${tracks}, minmax(0, 1fr))`,
    "& > *": { gridColumn: `span ${tracks / short}` },
    [`& > :nth-of-type(-n + ${inLongRows})`]: {
      gridColumn: `span ${tracks / long}`,
    },
  };
}
