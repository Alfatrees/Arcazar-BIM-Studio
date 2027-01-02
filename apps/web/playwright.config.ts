import { defineConfig, devices } from "@playwright/test";

/**
 * The browser tests run against the test harness (`tests/web/server/harness.py`, D-048): the real
 * server with a throw-away PostgreSQL and a development sign-in, serving the built application.
 * The application is built again before the server starts, so a run never serves an old build;
 * that build alone names the development sign-in (`VITE_SIGN_IN`), and it goes to `dist-dev`, so
 * the release build in `dist` never holds it.
 * The core's WebAssembly is built by `just build`. `ARCAZAR_WEB_PORT` moves it off port 4173
 * when that is taken.
 *
 * Every test runs in Chromium. Firefox and WebKit (Safari's engine) run the smoke test of the
 * main flow only (B0.5 R21, check V20; D-039): `pnpm run e2e` runs Chromium, `pnpm run
 * e2e-browsers` the other two. `pnpm run e2e-gpu` runs the large-model test headless with the
 * graphics card, where V19's frame threshold is judged (D-060).
 */
const port = process.env.ARCAZAR_WEB_PORT ?? "4173";

/** The tests that measure time: V10, V11 and V19, and B0.28 V10. */
const TIMING = [
  "smooth.spec.ts",
  "worker.spec.ts",
  "large.spec.ts",
  "rules-timing.spec.ts",
  "views-timing.spec.ts",
];

/** Compared with approved pictures, which hold for one kind of machine: GitHub's (B0.23 V16). */
const PICTURES = "pictures.spec.ts";

/** What the main run leaves to a run of its own. */
const APART = [...TIMING, PICTURES];

export default defineConfig({
  testDir: "tests",
  forbidOnly: true,
  retries: 0,
  // Two workers on the laptop, where more make the core's builds and the browsers compete; the
  // pipeline's machines keep Playwright's own choice (D-131 item 5).
  workers: process.env.CI ? undefined : 2,
  // The list in the terminal, and a report page to open in any browser (`pnpm exec playwright
  // show-report`), with each test's steps and screenshots.
  reporter: [["list"], ["html", { open: "never" }]],
  // B0.23 V16: each kind of machine draws letters its own way, so its pictures have a folder.
  snapshotPathTemplate: "{testDir}/pictures/{platform}/{arg}{ext}",
  // The default threshold, 0.2, lets a panel change its grey unseen.
  expect: {
    toHaveScreenshot: {
      threshold: 0.02,
      maxDiffPixels: 100,
      animations: "disabled",
      caret: "hide",
    },
  },
  use: {
    baseURL: `http://localhost:${port}`,
    // A cloud machine has a browser of its own (B1.31); elsewhere Playwright's is used.
    launchOptions: process.env.ARCAZAR_CHROMIUM
      ? { executablePath: process.env.ARCAZAR_CHROMIUM }
      : {},
  },
  projects: [
    // Every browser test but the timing ones (D-066) and the pictures, which run on their own.
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: APART },
    { name: "pictures", use: { ...devices["Desktop Chrome"] }, testMatch: PICTURES },
    // Frame times and main-thread task lengths: they depend on what else the computer is doing,
    // so they run alone, one at a time, never beside other heavy work (D-066).
    { name: "timing", use: { ...devices["Desktop Chrome"] }, testMatch: TIMING },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      testMatch: "smoke.spec.ts",
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testMatch: "smoke.spec.ts" },
    // V19's frame threshold, judged with the graphics card, headless (D-060). Not in the pipeline.
    {
      name: "chromium-gpu",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist"] },
      },
      testMatch: "large.spec.ts",
    },
    // B0.28 V10: how fast a view appears, judged with the graphics card in the same way.
    {
      name: "views-gpu",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist"] },
      },
      testMatch: "views-timing.spec.ts",
    },
  ],
  webServer: {
    command: `pnpm run build-dev && uv run --no-sync python ../../tests/web/server/harness.py --port ${port} --web dist-dev`,
    url: `http://localhost:${port}/api/v1/health`,
    env: { VITE_SIGN_IN: "development" },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
