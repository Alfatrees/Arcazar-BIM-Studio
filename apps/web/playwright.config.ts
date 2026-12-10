import { defineConfig, devices } from "@playwright/test";

/**
 * The browser tests run against the test harness (`tests/web/server/harness.py`, D-048): the real
 * server with a throw-away PostgreSQL and a development sign-in, serving the built application.
 * The application is built again before the server starts, so a run never serves an old build;
 * that build alone names the development sign-in (`VITE_SIGN_IN`).
 * The core's WebAssembly is built by `just build`. `ARCAZAR_WEB_PORT` moves it off port 4173
 * when that is taken.
 */
const port = process.env.ARCAZAR_WEB_PORT ?? "4173";

export default defineConfig({
  testDir: "tests",
  forbidOnly: true,
  retries: 0,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm run build && uv run --no-sync python ../../tests/web/server/harness.py --port ${port} --web dist`,
    url: `http://localhost:${port}/api/v1/health`,
    env: { VITE_SIGN_IN: "development" },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
