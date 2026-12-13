import axios from "axios";
import { afterCaptcha, CAPTCHA_HEADER, needsCaptcha } from "./captcha";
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

// `code` is the backend's stable error name (API.md "Error codes"), when the
// answer has one.
export class ApiError extends Error {
  constructor(status, message, details, code) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

const http = axios.create({
  baseURL: API_URL,
  // request() below reads the status itself.
  validateStatus: () => true,
});

// `body` is sent as JSON. `file` ({ body, type, headers }) sends raw bytes
// with their own Content-Type instead, for POST /attachments.
export async function request(
  path,
  { method = "GET", body, file, auth = false } = {},
) {
  // Read here and not in an interceptor, which runs later: signing out clears
  // the token right after it asks for this request.
  const token = auth && getToken();
  const send = (captcha) =>
    http.request({
      url: path,
      method,
      data: file ? file.body : body,
      headers: {
        ...(file && { "Content-Type": file.type, ...file.headers }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(captcha && { [CAPTCHA_HEADER]: captcha }),
      },
    });
  let res = await send();
  if (needsCaptcha(res)) res = (await afterCaptcha(send)) || res;
  // An empty or non JSON body arrives as text.
  const data = res.data && typeof res.data === "object" ? res.data : null;

  if (res.status === 401) onUnauthorized(data && data.error);
  if (res.status >= 400) {
    throw new ApiError(
      res.status,
      (data && data.error) || `Request failed with status ${res.status}`,
      data && data.details,
      data && data.code,
    );
  }
  return data;
}
