/**
 * B0.18 R27: the place chosen in Search an address is stored as the project's address (the
 * catalogue's `arc.site.address` of the site), and read again when the project is reopened from
 * the server. The real core, through the open project's `PlotCore` (`test-link.ts`).
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "../core.js";
import { addressText, readAddress, storeAddress } from "./address.js";
import { MemoryServer, testPlotCore } from "./test-link.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);

test("a place's address is its name and where it is", () => {
  expect(
    addressText({
      label: "Gomti Nagar",
      detail: "Lucknow, Uttar Pradesh, India",
      place: { latitude: 26.8508, longitude: 80.9993 },
    }),
  ).toBe("Gomti Nagar, Lucknow, Uttar Pradesh, India");
  expect(
    addressText({ label: "Lucknow", detail: "", place: { latitude: 26.85, longitude: 80.95 } }),
  ).toBe("Lucknow");
});

test("the address is stored, and read again when the project is reopened", async () => {
  const core = await loadCore(await readFile(wasm));
  const server = new MemoryServer(core);
  const first = testPlotCore(core, server);
  expect(await readAddress(first)).toBeNull();
  await storeAddress(first, "Gomti Nagar, Lucknow, Uttar Pradesh, India");
  expect(await readAddress(first)).toBe("Gomti Nagar, Lucknow, Uttar Pradesh, India");
  // A second place chosen later replaces the first.
  await storeAddress(first, "Vibhuti Khand, Gomti Nagar, Lucknow, Uttar Pradesh, India");

  const reopened = testPlotCore(core, server);
  expect(await readAddress(reopened)).toBe(
    "Vibhuti Khand, Gomti Nagar, Lucknow, Uttar Pradesh, India",
  );
});
