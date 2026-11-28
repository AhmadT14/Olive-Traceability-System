import fs from "node:fs";
import { buildSpec } from "../src/api/openapi/spec.js";

fs.writeFileSync("openapi.json", JSON.stringify(buildSpec(), null, 2) + "\n");

console.log("openapi.json written");
