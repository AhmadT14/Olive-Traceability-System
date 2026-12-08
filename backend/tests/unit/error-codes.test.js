import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ERROR_CODES, notRoleCode } from "../../src/errorCodes.js";
import { conflict, internalError } from "../../src/errors.js";
import { sendError } from "../../src/api/errorHandler.js";

const SRC = join(import.meta.dirname, "../../src");

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return path.endsWith(".js") ? [path] : [];
  });
}

const CODE_PATTERNS = [
  /\b(?:badRequest|unprocessable|unauthorized|forbidden|notFound|conflict|serviceUnavailable|unsupportedType|deny)\(\s*"([A-Z_]+)"/g,
  /\bcode: "([A-Z_]+)"/g,
  /\? "([A-Z_]+)" : "([A-Z_]+)",\n/g,
];

const HELPER_CALL =
  /\b(badRequest|unprocessable|unauthorized|forbidden|notFound|conflict|serviceUnavailable)\(\s*([^\s,)]+)/g;

describe("error codes", () => {
  const files = sourceFiles(SRC).filter(
    (file) => !file.endsWith("errorCodes.js") && !file.endsWith("errors.js"),
  );

  it("lists every code used in the source", () => {
    const used = new Set();
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const pattern of CODE_PATTERNS) {
        for (const match of text.matchAll(pattern)) {
          match.slice(1).forEach((code) => code && used.add(code));
        }
      }
    }
    const unknown = [...used].filter((code) => !ERROR_CODES.includes(code));
    expect(unknown).toEqual([]);
    expect(used.size).toBeGreaterThan(50);
  });

  it("gives every error helper call a code first", () => {
    const withoutCode = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(HELPER_CALL)) {
        const first = match[2];
        const ok =
          /^"[A-Z_]+"$/.test(first) ||
          first.startsWith("notRoleCode(") ||
          first === "check.code" ||
          first === "field";
        if (!ok) withoutCode.push(`${file}: ${match[0]}`);
      }
    }
    expect(withoutCode).toEqual([]);
  });

  it("has a code for every stage role", () => {
    for (const role of [
      "FARMER",
      "MILL",
      "STORAGE",
      "EXPORTER",
      "IMPORTER",
      "RETAILER",
      "TRANSPORTER",
    ]) {
      expect(ERROR_CODES).toContain(notRoleCode(role));
    }
  });

  it("has no duplicate codes", () => {
    expect(new Set(ERROR_CODES).size).toBe(ERROR_CODES.length);
  });

  it("sends the code next to the message", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const send = (err) => {
      const res = { headersSent: false, req: { id: "t" } };
      res.status = (status) => {
        res.statusCode = status;
        return res;
      };
      res.json = (body) => {
        res.body = body;
        return res;
      };
      sendError(res, err);
      return res;
    };

    const conflictRes = send(
      conflict("JOB_NOT_AVAILABLE", "job is not available"),
    );
    expect(conflictRes.statusCode).toBe(409);
    expect(conflictRes.body).toEqual({
      error: "job is not available",
      code: "JOB_NOT_AVAILABLE",
    });

    expect(
      send(internalError("chain read failed", new Error("boom"))).body,
    ).toEqual({ error: "chain read failed", code: "INTERNAL_ERROR" });

    expect(send(new Error("boom")).body).toEqual({
      error: "internal server error",
      code: "INTERNAL_ERROR",
    });
  });
});
