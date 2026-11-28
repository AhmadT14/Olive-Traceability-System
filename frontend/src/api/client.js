import { API_URL } from "./config";

export const TOKEN_KEY = "olive_token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// "?a=1&b=2" from the params that are set, or "".
export function queryOf(params) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== "" && v != null),
  ).toString();
  return query ? `?${query}` : "";
}

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// `body` is sent as JSON. `file` ({ body, type, headers }) sends raw bytes
// with their own Content-Type instead, for POST /attachments.
export async function request(
  path,
  { method = "GET", body, file, auth = false } = {},
) {
  const headers = {};
  if (file) Object.assign(headers, { "Content-Type": file.type }, file.headers);
  else if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: file
      ? file.body
      : body !== undefined
        ? JSON.stringify(body)
        : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non JSON body */
  }

  if (res.status === 401) onUnauthorized(data && data.error);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      (data && data.error) || `Request failed with status ${res.status}`,
      data && data.details,
    );
  }
  return data;
}
