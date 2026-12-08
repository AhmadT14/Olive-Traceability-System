// Checks that src/i18n/locales/en.js and ar.js have the same keys, and that
// a text uses the same {{values}} in both. Plural forms (_one, _other, ...)
// count as one key, since Arabic has more of them than English.
// Run with: npm run i18n:check
import process from "node:process";
import ar from "../src/i18n/locales/ar.js";
import en from "../src/i18n/locales/en.js";

const PLURAL = /_(zero|one|two|few|many|other)$/;

function leaves(object, prefix = "", out = new Map()) {
  for (const [key, value] of Object.entries(object)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      leaves(value, path, out);
    } else {
      const base = path.replace(PLURAL, "");
      const values = JSON.stringify(value).match(/\{\{\w+\}\}/g) || [];
      const known = out.get(base) || new Set();
      values.forEach((v) => known.add(v));
      out.set(base, known);
    }
  }
  return out;
}

const english = leaves(en);
const arabic = leaves(ar);
const problems = [];
for (const key of english.keys()) {
  if (!arabic.has(key)) problems.push(`missing in ar.js: ${key}`);
}
for (const [key, values] of arabic) {
  if (!english.has(key)) {
    problems.push(`missing in en.js: ${key}`);
    continue;
  }
  const other = english.get(key);
  const differ =
    values.size !== other.size || [...values].some((v) => !other.has(v));
  // {{count}} may be left out of a plural form ("one label").
  const ignoreCount = [...values, ...other].every((v) => v === "{{count}}");
  if (differ && !ignoreCount) {
    problems.push(
      `different values in ${key}: en ${[...other]} / ar ${[...values]}`,
    );
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`en.js and ar.js match (${english.size} texts).`);
