import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/** The workspace is the only page of a production build. The test build (`pnpm run build-dev`,
 * mode `testbuild`) also holds the pages the browser tests open (B0.13 R29). */
const TEST_PAGES = {
  gallery: "gallery.html",
  "core-check": "core-check.html",
  "worker-check": "worker-check.html",
};

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build: {
    target: "es2022",
    rolldownOptions: {
      input: {
        workspace: "index.html",
        ...(mode === "testbuild" ? TEST_PAGES : {}),
      },
    },
  },
  test: { include: ["src/**/*.test.ts"] },
}));
