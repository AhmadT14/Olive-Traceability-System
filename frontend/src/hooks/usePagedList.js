import { useState } from "react";
import { useAsync } from "./useAsync";

// Rows per page on every paged list.
export const PAGE_SIZE = 20;

// Pages a list in the browser. `load()` returns the whole list (the routes
// send everything without `limit`); `key` names the filters, and a new key
// goes back to the first page. A null key skips loading.
//
// The routes can page on the server (`limit`, `offset`), but they send no
// total, so the page could not say "Page 2 of 5". Until the backend sends
// one (BACKEND_REQUESTS.md), the whole list is loaded: these admin lists
// are short.
export function usePagedList(load, key, size = PAGE_SIZE) {
  const [at, setAt] = useState({ key, page: 0 });
  // Forget the old page, so clearing the filters does not bring it back.
  if (at.key !== key) setAt({ key, page: 0 });
  const result = useAsync(load, key);
  const all = result.data;
  const total = all ? all.length : 0;
  const pages = Math.max(Math.ceil(total / size), 1);
  // A shorter list after a refresh keeps the page in range.
  const page = Math.min(at.key === key ? at.page : 0, pages - 1);
  return {
    ...result,
    rows: all ? all.slice(page * size, (page + 1) * size) : null,
    page,
    pages,
    total,
    first: page * size + 1,
    goTo: (next) =>
      setAt({ key, page: Math.min(Math.max(next, 0), pages - 1) }),
  };
}
