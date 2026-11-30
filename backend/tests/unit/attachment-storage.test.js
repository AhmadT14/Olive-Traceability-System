import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { stubModule, stubReader } from "../support/stubModule.js";

const reader = stubReader();
stubModule("db/db.js", [], { db: {} });
const filesRepo = stubModule("db/repositories/attachment.repository.js", [
  "insertIfAbsent",
  "findInfo",
  "findBySha256",
]);
const { ATTACHMENT_MAX_BYTES, getAttachment, uploadAttachment } =
  await import("../../src/services/attachments.service.js");
const { attachmentResponseSchema } =
  await import("../../src/validation/response.schemas.js");

const MILL = "0xAAAA000000000000000000000000000000000001";
const NOBODY = "0xbbbb000000000000000000000000000000000002";
const PDF = Buffer.from("%PDF-1.7\nlab report\n%%EOF");
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("rest"),
]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0x10, 0, 0, 0]),
  Buffer.from("WEBPVP8 "),
]);
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

let stored;
beforeEach(() => {
  stored = new Map();
  reader.hasRole = async (role, address) => address === MILL && role === "MILL";
  filesRepo.insertIfAbsent = async (values) => {
    if (stored.has(values.sha256)) return [];
    stored.set(values.sha256, values);
    return [{ sha256: values.sha256 }];
  };
  filesRepo.findInfo = async (hash) =>
    stored.has(hash) ? [stored.get(hash)] : [];
  filesRepo.findBySha256 = filesRepo.findInfo;
});

test("a participant uploads a PDF; the server computes its SHA-256", async () => {
  const result = await uploadAttachment(
    { address: MILL },
    {
      contentType: "application/pdf; charset=binary",
      body: PDF,
      fileName: encodeURIComponent("تقرير المختبر.pdf"),
    },
  );
  assert.equal(result.status, 201);
  assert.deepEqual(result.body, {
    sha256: sha(PDF),
    contentType: "application/pdf",
    size: PDF.length,
    fileName: "تقرير المختبر.pdf",
  });
  assert.ok(attachmentResponseSchema.safeParse(result.body).success);
  const row = stored.get(sha(PDF));
  assert.equal(row.uploadedBy, MILL.toLowerCase());
  assert.ok(row.bytes.equals(PDF));
});

test("uploading the same file again keeps the first copy and answers 200", async () => {
  await uploadAttachment(
    { address: MILL },
    { contentType: "image/png", body: PNG, fileName: "first.png" },
  );
  const again = await uploadAttachment(
    { address: MILL },
    { contentType: "image/png", body: PNG, fileName: "second.png" },
  );
  assert.equal(again.status, 200);
  assert.equal(again.body.fileName, "first.png");
  assert.equal(stored.size, 1);
});

test("every allowed type is accepted when its bytes match", async () => {
  for (const [contentType, body] of [
    ["image/jpeg", JPEG],
    ["image/webp", WEBP],
  ]) {
    const { status } = await uploadAttachment(
      { address: MILL },
      { contentType, body },
    );
    assert.equal(status, 201, contentType);
  }
});

test("wrong types, mismatched content and empty bodies are refused", async () => {
  const user = { address: MILL };
  await assert.rejects(
    uploadAttachment(user, { contentType: "text/html", body: PDF }),
    { status: 415 },
  );
  await assert.rejects(
    uploadAttachment(user, { contentType: undefined, body: PDF }),
    { status: 415 },
  );
  await assert.rejects(
    uploadAttachment(user, { contentType: "image/png", body: PDF }),
    { status: 415, message: "file content does not match its type" },
  );
  await assert.rejects(
    uploadAttachment(user, {
      contentType: "application/pdf",
      body: Buffer.alloc(0),
    }),
    { status: 400 },
  );
  await assert.rejects(
    uploadAttachment(user, { contentType: "application/pdf", body: {} }),
    { status: 400 },
  );
  assert.equal(stored.size, 0);
});

test("a wallet with no role can upload only a PDF", async () => {
  await assert.rejects(
    uploadAttachment(
      { address: NOBODY },
      { contentType: "image/png", body: PNG },
    ),
    { status: 403 },
  );
  const result = await uploadAttachment(
    { address: NOBODY },
    { contentType: "application/pdf", body: PDF },
  );
  assert.equal(result.body.contentType, "application/pdf");
});

test("file names lose any path and control characters", async () => {
  const upload = async (fileName) =>
    (
      await uploadAttachment(
        { address: MILL },
        {
          contentType: "application/pdf",
          body: Buffer.concat([PDF, Buffer.from(fileName)]),
          fileName,
        },
      )
    ).body.fileName;
  assert.equal(
    await upload(encodeURIComponent("C:\\docs\\report.pdf")),
    "report.pdf",
  );
  assert.equal(await upload(encodeURIComponent("../../etc/passwd")), "passwd");
  assert.equal(await upload(encodeURIComponent('a"b\u0007c.pdf')), "abc.pdf");
  assert.equal(await upload("   "), null);
  await assert.rejects(
    uploadAttachment(
      { address: MILL },
      { contentType: "application/pdf", body: PDF, fileName: "%E0%A4%A" },
    ),
    { status: 400 },
  );
});

test("a file is found by its hash, in any letter case", async () => {
  await uploadAttachment(
    { address: MILL },
    { contentType: "application/pdf", body: PDF },
  );
  const file = await getAttachment(sha(PDF).toUpperCase());
  assert.ok(file.bytes.equals(PDF));
  await assert.rejects(getAttachment("f".repeat(64)), { status: 404 });
  await assert.rejects(getAttachment("not-a-hash"), { status: 400 });
});

test("the upload limit is 5 MB", () => {
  assert.equal(ATTACHMENT_MAX_BYTES, 5 * 1024 * 1024);
});
