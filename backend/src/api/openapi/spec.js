import { z } from "zod";
import { routes } from "./routes.js";
import { ERROR_CODES } from "../../errorCodes.js";

const ERRORS = {
  400: "Malformed request, path or query parameter",
  401: "Missing, invalid, expired or signed-out token",
  403: "The caller's role or wallet may not do this",
  404: "Not found",
  409: "Conflicts with the current chain or workflow state",
  413: "File over 5 MB",
  415: "Unsupported file type",
  422: "Body fails its field schema",
  429: "Too many requests (TOO_MANY_REQUESTS, with Retry-After), or a public lookup that needs a CAPTCHA (CAPTCHA_REQUIRED)",
  500: "Chain or database failure",
  503: "Chain, session store or CAPTCHA check unavailable",
};

// Converts a Zod schema to JSON Schema, showing dates as date-time strings.
function jsonSchema(schema, io) {
  const { $schema: _draft, ...rest } = z.toJSONSchema(schema, {
    io,
    unrepresentable: "any",
    override: ({ zodSchema, jsonSchema: out }) => {
      if (zodSchema._zod.def.type === "date") {
        out.type = "string";
        out.format = "date-time";
      }
    },
  });
  return rest;
}

// Turns an Express path like /batches/:id into OpenAPI form /batches/{id}.
const toOpenApiPath = (path) => path.replace(/:([A-Za-z0-9_]+)/g, "{$1}");

// Lists a route's path and query parameters for OpenAPI.
function parameters({ params = {}, query = {} }) {
  const list = [];
  for (const [name, schema] of Object.entries(params)) {
    list.push({
      name,
      in: "path",
      required: true,
      schema: jsonSchema(schema, "input"),
    });
  }
  for (const [name, schema] of Object.entries(query)) {
    list.push({
      name,
      in: "query",
      required: !schema.safeParse(undefined).success,
      schema: jsonSchema(schema, "input"),
    });
  }
  return list;
}

// Describes a route's request body: a file upload or a JSON body.
function requestBody(route) {
  if (route.upload) {
    return {
      required: true,
      content: Object.fromEntries(
        ["application/pdf", "image/png", "image/jpeg", "image/webp"].map(
          (type) => [type, { schema: { type: "string", format: "binary" } }],
        ),
      ),
    };
  }
  if (!route.body) return undefined;
  return {
    required: true,
    content: {
      "application/json": { schema: jsonSchema(route.body, "input") },
    },
  };
}

// Describes a route's success response.
function success(route) {
  const status = route.status ?? 200;
  if (status === 204) return { 204: { description: "No content" } };
  if (route.content && !route.response) {
    return {
      [status]: { description: "OK", content: { [route.content]: {} } },
    };
  }
  const body = route.response
    ? {
        content: {
          "application/json": { schema: jsonSchema(route.response, "output") },
        },
      }
    : {};
  return { [status]: { description: "OK", ...body } };
}

// Builds the OpenAPI operation for one route.
function operation(route) {
  const responses = { ...success(route) };
  for (const [status, description] of Object.entries(route.responses ?? {})) {
    responses[status] = {
      description,
      ...(route.response
        ? {
            content: {
              "application/json": {
                schema: jsonSchema(route.response, "output"),
              },
            },
          }
        : {}),
    };
  }
  for (const status of route.errors ?? []) {
    responses[status] = { $ref: `#/components/responses/E${status}` };
  }
  const body = requestBody(route);
  const params = parameters(route);
  return {
    tags: [route.tag],
    summary: route.summary,
    operationId: `${route.method}${route.path
      .replace(/:([A-Za-z0-9_]+)/g, "by-$1")
      .replace(/[^A-Za-z0-9]+(.)?/g, (_, c = "") => c.toUpperCase())}`,
    ...(route.auth ? { security: [{ bearerAuth: [] }] } : {}),
    ...(params.length > 0 ? { parameters: params } : {}),
    ...(body ? { requestBody: body } : {}),
    responses,
  };
}

// Builds the full OpenAPI document from the route list.
export function buildSpec() {
  const paths = {};
  for (const route of routes) {
    const path = toOpenApiPath(route.path);
    paths[path] ??= {};
    paths[path][route.method] = operation(route);
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "Olive Traceability API",
      version: "1.0.0",
      description:
        "Generated from the backend's Zod schemas. Rules and workflows are described in API.md.",
    },
    servers: [{ url: "/" }],
    tags: [...new Set(routes.map((route) => route.tag))].map((name) => ({
      name,
    })),
    paths,
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
      schemas: {
        Error: {
          type: "object",
          required: ["error", "code"],
          properties: {
            error: { type: "string" },
            code: { type: "string", enum: [...ERROR_CODES] },
            details: { type: "object" },
          },
        },
      },
      responses: Object.fromEntries(
        Object.entries(ERRORS).map(([status, description]) => [
          `E${status}`,
          {
            description,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
              },
            },
          },
        ]),
      ),
    },
  };
}
