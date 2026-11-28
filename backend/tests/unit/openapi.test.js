import { readFileSync } from "node:fs";
import { once } from "node:events";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createApp } from "../../src/app.js";
import { routes } from "../../src/api/openapi/routes.js";
import { buildSpec } from "../../src/api/openapi/spec.js";

function expressRoutes(app) {
  const found = [];
  for (const layer of app.router.stack) {
    const stack = layer.route ? [layer] : (layer.handle?.stack ?? []);
    for (const inner of stack) {
      if (!inner.route) continue;
      for (const method of Object.keys(inner.route.methods)) {
        found.push(`${method} ${inner.route.path}`);
      }
    }
  }
  return found.sort();
}

const listed = routes.map((route) => `${route.method} ${route.path}`).sort();

let server;
let base;
beforeAll(async () => {
  server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => new Promise((resolve) => server.close(resolve)));

test("every Express route is in the OpenAPI route list, and only those", () => {
  expect(listed).toEqual(expressRoutes(createApp()));
});

test("no route is listed twice", () => {
  expect(new Set(listed).size).toBe(listed.length);
});

test("every operation has a tag, a summary and a success response", () => {
  for (const [path, operations] of Object.entries(buildSpec().paths)) {
    for (const [method, operation] of Object.entries(operations)) {
      const label = `${method} ${path}`;
      expect(operation.tags, label).toHaveLength(1);
      expect(operation.summary, label).toBeTruthy();
      expect(
        Object.keys(operation.responses).some((code) => code.startsWith("2")),
        label,
      ).toBe(true);
    }
  }
});

test("path parameters match the placeholders in the path", () => {
  for (const [path, operations] of Object.entries(buildSpec().paths)) {
    const names = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
    for (const operation of Object.values(operations)) {
      const inPath = (operation.parameters ?? [])
        .filter((parameter) => parameter.in === "path")
        .map((parameter) => parameter.name);
      expect(inPath, path).toEqual(names);
    }
  }
});

test("a signed-in route asks for the bearer token, a public one does not", () => {
  const spec = buildSpec();
  expect(spec.paths["/auth/me"].get.security).toEqual([{ bearerAuth: [] }]);
  expect(spec.paths["/batches/{id}/verify"].get.security).toBeUndefined();
});

test("dates in responses are described as ISO strings", () => {
  const job = buildSpec().paths["/transporter-jobs"].get.responses[200];
  expect(JSON.stringify(job)).toContain('"format":"date-time"');
});

test("the committed openapi.json is up to date (run npm run docs:openapi)", () => {
  const committed = JSON.parse(
    readFileSync(new URL("../../openapi.json", import.meta.url), "utf8"),
  );
  expect(committed).toEqual(buildSpec());
});

test("GET /openapi.json serves the spec", async () => {
  const response = await fetch(`${base}/openapi.json`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(buildSpec());
});

test("GET /docs/ serves Swagger UI", async () => {
  const response = await fetch(`${base}/docs/`);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/html");
  const html = await response.text();
  expect(html).toContain("swagger-ui");

  const init = await fetch(`${base}/docs/swagger-ui-init.js`);
  expect(init.status).toBe(200);
  expect(await init.text()).toContain("Olive Traceability API");
});
