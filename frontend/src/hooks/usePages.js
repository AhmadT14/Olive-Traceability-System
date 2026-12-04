import { useState } from "react";

// Rows per page on every paged list.
export const PAGE_SIZE = 20;

// Pages a list in the browser, for the Pager. `all` is null until it is
// loaded. `key` names the filters, and a new key goes back to page 1.
export function usePages(all, key, size = PAGE_SIZE) {
  const [at, setAt] = useState({ key, page: 0 });
  // Forget the old page, so clearing the filters does not bring it back.
  if (at.key !== key) setAt({ key, page: 0 });
  const total = all ? all.length : 0;
  const pages = Math.max(Math.ceil(total / size), 1);
  // A shorter list after a refresh keeps the page in range.
  const page = Math.min(at.key === key ? at.page : 0, pages - 1);
  return {
    rows: all ? all.slice(page * size, (page + 1) * size) : null,
    page,
    pages,
    total,
    first: page * size + 1,
    goTo: (next) =>
      setAt({ key, page: Math.min(Math.max(next, 0), pages - 1) }),
  };
}
