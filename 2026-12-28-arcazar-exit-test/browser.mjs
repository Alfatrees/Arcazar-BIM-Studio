// One browser that stays open; the steps join it.
import { createRequire } from "node:module";
const require = createRequire("C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/apps/web/package.json");
const { chromium } = require("@playwright/test");
const b = await chromium.launchPersistentContext("C:/Users/arpra/claude-api-apps/apps/2026-12-28-arcazar-exit-test/profile", { args: ["--remote-debugging-port=9333"], viewport: { width: 1440, height: 900 }, headless: true });
console.log("browser ready"); await new Promise(() => {}); void b;
