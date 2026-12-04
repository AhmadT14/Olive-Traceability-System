import { createHash } from "node:crypto";
import {
  API_URL,
  address,
  call,
  check,
  newBatchId,
  section,
  uploadFile,
} from "./support.js";

section("attachments", async () => {
  const batchId = newBatchId();
  const bytes = Buffer.from(`%PDF-1.4 lab report for ${batchId}`);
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

  const missing = await call("FARMER", "POST", "/batches/prepare", {
    batchId: `${batchId}-NOFILE`,
    destinationAddress: address("MILL"),
    harvest_date: "2026-10-01",
    location: "Nablus",
    olive_type: "Nabali",
    quantity: 100,
    cultivation_method: "organic",
    irrigation_method: "rain-fed",
    fertilizer_details: "compost",
    pesticide_details: "none",
    harvesting_method: "hand-picked",
    quality_details: "grade A",
    attachments: [{ name, sha256: "0".repeat(64) }],
  });
  check(
    "prepare with a file that was never uploaded is a 409",
    missing.status === 409 &&
      /attachment file is not stored/.test(missing.body.error ?? ""),
    `${missing.status} ${JSON.stringify(missing.body)}`,
  );
});
