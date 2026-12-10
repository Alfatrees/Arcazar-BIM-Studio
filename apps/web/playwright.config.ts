import { defineConfig, devices } from "@playwright/test";

/**
 * The browser tests run against the test harness (`tests/web/server/harness.py`, D-048): the real
 * server with a throw-away PostgreSQL and a development sign-in, serving the built application.
 * The application is built again before the server starts, so a run never serves an old build.
 * The core's WebAssembly is built by `just build`. `ARCAZAR_WEB_PORT` moves it off port 4173
 * when that is taken.
 *
 * Every test runs in Chromium. Firefox and WebKit (Safari's engine) run the smoke test of the
 * main flow only (B0.5 R21, check V20; D-039): `pnpm run e2e` runs Chromium, `pnpm run
 * e2e-browsers` the other two.
 */
const port = process.env.ARCAZAR_WEB_PORT ?? "4173";

export default defineConfig({
  testDir: "tests",
  forbidOnly: true,
  retries: 0,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] }, testMatch: "smoke.spec.ts" },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testMatch: "smoke.spec.ts" },
  ],
  webServer: {
    command: `pnpm run build && uv run --no-sync python ../../tests/web/server/harness.py --port ${port} --web dist`,
    url: `http://localhost:${port}/api/v1/health`,
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
