// Shared spacing of the landing page's sections.
export const section = { py: { xs: 7, md: 11 } };
export const list = { m: 0, p: 0, listStyle: "none" };

// As many equal columns of at least `min` px as fit.
export const columns = (min) =>
  `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))`;
