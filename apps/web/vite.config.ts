import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  build: {
    target: "es2022",
    rolldownOptions: {
      input: {
        workspace: "index.html",
        gallery: "gallery.html",
        "core-check": "core-check.html",
        "worker-check": "worker-check.html",
      },
    },
  },
  test: { include: ["src/**/*.test.ts"] },
});
