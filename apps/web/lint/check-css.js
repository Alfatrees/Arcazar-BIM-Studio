/**
 * Runs the token lint over every style sheet of the web application except the tokens file.
 * Part of `pnpm lint`. Exit code 0 means no literal colour or size outside the tokens.
 */
import console from "node:console";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { cssFindings } from "./tokens.js";

const root = fileURLToPath(new URL("../src/", import.meta.url));
const TOKENS = join("design", "tokens.css");

let count = 0;
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".css")) continue;
  const path = join(entry.parentPath, entry.name);
  if (relative(root, path) === TOKENS) continue;
  for (const finding of cssFindings(readFileSync(path, "utf8"))) {
    console.error(`${relative(root, path)} ${finding}`);
    count++;
  }
}
console.log(`token lint: ${String(count)} literal values outside src/design/tokens.css`);
process.exit(count === 0 ? 0 : 1);
