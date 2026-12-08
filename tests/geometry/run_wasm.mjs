// The WebAssembly half of check V12 of B0.2. Runs the fixture set and 200 random cases in
// the WebAssembly build of geom2d, writes the bytes beside the native run's, and compares
// the two byte for byte. Exits with 1 on the first difference.
//
// Usage: node tests/geometry/run_wasm.mjs <folder> <fixtures.json>
// The folder holds `pkg/` (wasm-bindgen's output for Node) and `native.bin`.

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const [folder, fixtures] = process.argv.slice(2);
if (!folder || !fixtures) {
  console.error("usage: node run_wasm.mjs <folder> <fixtures.json>");
  process.exit(2);
}
const require = createRequire(import.meta.url);
const geom2d = require(resolve(folder, "pkg", "geom2d.js"));

const wasm = Buffer.from(geom2d.fixture_bytes_wasm(readFileSync(fixtures, "utf8")));
writeFileSync(join(folder, "wasm.bin"), wasm);
const native = readFileSync(join(folder, "native.bin"));
console.log(`WebAssembly: ${wasm.length} bytes, native: ${native.length} bytes`);

if (wasm.length === 0) {
  console.error("the WebAssembly run gave no bytes: it could not read the fixtures");
  process.exit(1);
}
const shorter = Math.min(wasm.length, native.length);
for (let i = 0; i < shorter; i++) {
  if (wasm[i] !== native[i]) {
    console.error(`different at byte ${i}: native ${native[i]}, WebAssembly ${wasm[i]}`);
    process.exit(1);
  }
}
if (wasm.length !== native.length) {
  console.error(`same for ${shorter} bytes, then one output is longer`);
  process.exit(1);
}
console.log("identical: every result is the same bit for bit");
