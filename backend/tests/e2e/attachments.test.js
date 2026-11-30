import { createHash } from "node:crypto";
import { API_URL, check, section, uploadFile } from "./support.js";

section("attachments", async () => {
  const bytes = Buffer.from(`%PDF-1.4 lab report ${Date.now()}`);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const name = "lab-report.pdf";

  const uploaded = await uploadFile("FARMER", bytes, name);
  check(
    "a new file is stored and its hash returned",
    uploaded.status === 201 && uploaded.body?.sha256 === sha256,
    `${uploaded.status} ${JSON.stringify(uploaded.body)}`,
  );
  check(
    "the same bytes again are a 200, not a new file",
    (await uploadFile("FARMER", bytes, name)).status === 200,
  );

  const download = await fetch(`${API_URL}/attachments/${sha256}`);
  const downloaded = Buffer.from(await download.arrayBuffer());
  check(
    "the stored file downloads with the same bytes",
    download.status === 200 &&
      download.headers.get("content-type") === "application/pdf" &&
      downloaded.equals(bytes),
  );
});
