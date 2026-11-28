import { once } from "node:events";
import { afterAll, beforeAll } from "vitest";
import { createApp } from "../../src/app.js";
import { config } from "../../src/config.js";
import { signToken } from "../../src/auth/tokens.js";

export async function listen(app = createApp()) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;

  async function request(method, path, { token, body, headers = {} } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined && typeof body !== "string"
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body:
        body === undefined || typeof body === "string"
          ? body
          : JSON.stringify(body),
    });
    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: response.status, body: json, headers: response.headers };
  }

  const close = () => new Promise((resolve) => server.close(resolve));
  return { request, close };
}

export function useApp() {
  const api = {};
  let opened;
  beforeAll(async () => {
    opened = await listen();
    api.request = opened.request;
  });
  afterAll(() => opened.close());
  return (...args) => api.request(...args);
}

export const tokenFor = (address, roles = [], options) =>
  signToken({ address, roles }, config.JWT_SECRET, options);
