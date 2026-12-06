import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "./core.js";

const fixture = new URL("../../../tests/fixtures/core-hello.json", import.meta.url);
const wasm = new URL("./wasm/core_hello_bg.wasm", import.meta.url);

test.skip("the core returns the value in the shared fixture", async () => {
  const expected = (JSON.parse(await readFile(fixture, "utf8")) as { value: number }).value;
  const core = await loadCore(await readFile(wasm));
  const actual = core.helloValue();
  console.log(`core-hello from WebAssembly in Node: ${String(actual)}`);
  expect(actual).toBe(expected);
});
