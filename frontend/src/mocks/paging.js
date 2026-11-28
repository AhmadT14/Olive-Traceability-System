import { ApiError } from "../api/client";

// API.md "Paging": optional limit (1 to 100) and offset (0 or more). Without
// limit the whole list comes back. Other values are a 400.
export function pageOf(list, { limit, offset } = {}) {
  const has = (v) => v !== undefined && v !== null && v !== "";
  if (!has(limit)) return list;
  const l = Number(limit);
  const o = has(offset) ? Number(offset) : 0;
  if (!Number.isInteger(l) || l < 1 || l > 100) {
    throw new ApiError(400, "limit must be an integer from 1 to 100");
  }
  if (!Number.isInteger(o) || o < 0) {
    throw new ApiError(400, "offset must be a non-negative integer");
  }
  return list.slice(o, o + l);
}
