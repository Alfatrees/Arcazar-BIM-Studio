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

/** The tests that measure time: V10, V11 and V19. */
const TIMING = ["smooth.spec.ts", "worker.spec.ts", "large.spec.ts", "rules-timing.spec.ts"];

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
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    // Every browser test but the timing ones, which run on their own (D-066).
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: TIMING },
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
  ],
  webServer: {
    command: `pnpm run build-dev && uv run --no-sync python ../../tests/web/server/harness.py --port ${port} --web dist-dev`,
    url: `http://localhost:${port}/api/v1/health`,
    env: { VITE_SIGN_IN: "development" },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
