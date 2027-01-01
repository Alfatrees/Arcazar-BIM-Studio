// A walk with on-screen controls only, for the try-out; never committed.
import { chromium } from "@playwright/test";
import fs from "node:fs";
const OUT = "../../../2026-12-25-arcazar-review/B0.27/tryout/";
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const page = await c.newPage(); page.setDefaultTimeout(8000);
const log = [];
page.on("console", (m) => { if (m.type() === "error") log.push("CONSOLE " + m.text().slice(0, 200)); });
page.on("pageerror", (e) => log.push("PAGEERROR " + e.message.slice(0, 200)));
let n = 0;
const shot = async (name) => { n++; await page.screenshot({ path: `${OUT}${String(n).padStart(2, "0")}-${name}.png` }); };
const step = async (name, f) => { const t = Date.now(); try { const r = await f(); console.log("ok  ", name, Date.now() - t, "ms", r ?? ""); } catch (e) { console.log("FAIL", name, String(e.message).split("\n").slice(0, 4).join(" | ").slice(0, 300)); } await shot(name.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)); };
const { walk } = await import("./zz-steps.mjs?" + Date.now());
await walk({ page, c, b, step, shot });
for (const l of log) console.log(l);
await b.close();
