import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config.js";

/** Records the prepared models (`record-fixtures.ts`, D-131 item 5) with the browser tests' own
 * server. Not part of any test run. */
export default defineConfig({
  ...base,
  testDir: ".",
  testMatch: "record-fixtures.ts",
  reporter: "list",
  workers: 1,
  projects: [{ name: "record", use: { ...devices["Desktop Chrome"] } }],
});
