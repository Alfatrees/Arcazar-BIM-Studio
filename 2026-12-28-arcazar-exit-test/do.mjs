// node do.mjs <step file>: runs a step in the open browser. The file exports default async ({page, shot, say, C}).
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const require = createRequire("C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/apps/web/package.json");
const { chromium } = require("@playwright/test");
const b = await chromium.connectOverCDP("http://127.0.0.1:9333");
const c = b.contexts()[0]; const page = c.pages()[0] ?? (await c.newPage()); page.setDefaultTimeout(10000);
await page.setViewportSize({ width: 1440, height: 900 });
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 250)); });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 250)));
const shot = (n) => page.screenshot({ path: `C:/Users/arpra/claude-api-apps/apps/2026-12-28-arcazar-exit-test/pictures/${n}.png` });
const text = async (l) => (await (typeof l === "string" ? page.locator(l) : l).first().innerText()).replace(/\s+/g, " ").trim();
const names = async (l) => (await (typeof l === "string" ? page.locator(l) : l).first().locator("button:visible, a:visible, input:visible, select:visible, textarea:visible, [role=radio]:visible, [role=tab]:visible").evaluateAll((a) => a.map((e) => (e.getAttribute("aria-label") || e.labels?.[0]?.innerText || e.innerText || e.placeholder || e.tagName).replace(/\s+/g, " ").trim().slice(0, 50) + (e.disabled ? "(grey)" : "")))).join(" ; ");
const wait = (ms) => page.waitForTimeout(ms);
try { await (await import(pathToFileURL(process.argv[2]).href)).default({ page, c, shot, text, names, wait, say: (...a) => console.log(...a) }); }
catch (e) { console.log("FAIL", String(e.message).slice(0, 700)); await shot("zz-fail"); }
await b.close();
