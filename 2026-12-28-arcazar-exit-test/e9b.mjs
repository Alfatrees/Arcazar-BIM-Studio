// E9: each of the planted faults by itself, in a project of a throw-away database: listed? repaired after a person keeps it? logged?
import { createRequire } from "node:module";
const require = createRequire("C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/apps/web/package.json");
const { chromium } = require("@playwright/test");
const U = "http://localhost:4193/", b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const clean = (s) => s.replace(/\s+/g, " ").trim();
const list = process.argv.slice(2).map(Number);
for (const n of list) {
  const page = await c.newPage(); page.setDefaultTimeout(15000); const errors = []; page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
  try {
    const { token } = await (await c.request.post(U + "dev/sign-in", { data: { person: `e9 ${n} ${Date.now() % 1e6}` } })).json();
    const r = await c.request.post(U + "dev/planted", { headers: { Authorization: `Bearer ${token}` }, data: { faults: [n] }, timeout: 90000 });
    if (!r.ok()) { console.log(n, "NOT PLANTED", r.status()); await page.close(); continue; }
    await page.addInitScript((t) => sessionStorage.setItem("arcazar.session", JSON.stringify({ person: "e9", token: t, provider: "development" })), token);
    await page.goto(U + "projects/" + (await r.json()).project);
    const failed = page.locator('[data-page="failed"]'), frame = page.locator(".new-frame[data-shell-ready]");
    await failed.or(frame).first().waitFor({ timeout: 30000 }); await page.waitForTimeout(2500);
    const lost = await failed.count(); let at = failed;
    if (!lost) { await page.locator(".rail").getByRole("button", { name: /^Issues/ }).click(); at = page.locator('[data-panel="left"]'); await at.getByRole("button", { name: "Look now" }).click(); }
    const rows = at.locator("[data-issue-row]"); await rows.first().waitFor({ timeout: 40000 }).catch(() => {}); await page.waitForTimeout(3000);
    const seen = (await rows.allInnerTexts()).map(clean); console.log(`FAULT ${n}${lost ? " (project does not open)" : ""}: ${seen.length ? seen.join(" || ") : "NOTHING LISTED"}`);
    if (!seen.length) { await page.screenshot({ path: `C:/Users/arpra/claude-api-apps/apps/2026-12-28-arcazar-exit-test/pictures/e9-${n}.png` }); await page.close(); continue; }
    await rows.first().click(); const one = at.locator("[data-issue]"); await one.waitFor(); console.log("   says:", clean(await one.innerText()).slice(0, 420));
    const fix = one.getByRole("button", { name: "Fix and report" });
    if ((await fix.count()) && (await fix.getAttribute("aria-disabled")) !== "true") {
      await fix.click(); await one.locator("[data-repair-words]").waitFor({ timeout: 40000 }); console.log("   proposes:", clean(await one.locator("[data-repair-words]").innerText()).slice(0, 260), "| state before Keep:", await one.getAttribute("data-state"));
      await one.getByRole("button", { name: "Keep", exact: true }).click();
      await page.waitForFunction(() => { const e = document.querySelector("[data-issue]"); return e === null || e.dataset.state === "fixed"; }, undefined, { timeout: 40000 }).catch(() => {});
      await page.waitForTimeout(1500);
      if (!lost) { await at.getByRole("button", { name: "Look now" }).click().catch(() => {}); await page.waitForTimeout(5000); await at.getByRole("tab", { name: "Repairs" }).click(); await page.waitForTimeout(1500); console.log("   log:", clean(await at.innerText()).slice(0, 420)); await at.getByRole("tab", { name: "Issues", exact: true }).click(); await page.waitForTimeout(800); const open = at.getByRole("list", { name: "Open issues" }).locator("[data-issue-row]"); console.log("   still open:", (await open.allInnerTexts()).map(clean).join(" || ") || "none"); }
      else console.log("   project opens after the repair:", await frame.isVisible());
    } else console.log("   no repair offered");
    if (errors.length) console.log("   PAGE ERRORS:", errors.join(" / "));
  } catch (e) { console.log(n, "FAIL", String(e.message).slice(0, 300)); await page.screenshot({ path: `C:/Users/arpra/claude-api-apps/apps/2026-12-28-arcazar-exit-test/pictures/e9-${n}-fail.png` }).catch(() => {}); }
  await page.close();
}
await b.close();
