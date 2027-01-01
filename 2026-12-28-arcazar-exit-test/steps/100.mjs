import { writeFileSync } from "node:fs";
import * as L from "./lib.mjs";
const e = process.env;
export default async ({ page, shot, text, wait, say }) => {
  const tag = e.TAG; let report = null;
  page.on("response", async (r) => { if (/research.*report|report.*research/.test(r.url())) { try { report = await r.json(); } catch {} } });
  await L.signIn(page, "Exit test");
  await L.newProject(page, `Research ${e.CITY} 29 Dec`); await L.pin(page, +e.LAT, +e.LON);
  await L.sides(page, [20, 10, 20, 10], [90, 90, 90, 90]); await L.front(page, "B", 9);
  await L.shelf(page, "Rules"); await wait(1500); const l = L.left(page); say("PROPOSED:", (await text(l)).slice(0, 500));
  if (!(await l.getByLabel("City").isVisible().catch(() => false))) await l.locator("details.rules-own summary").click();
  await l.getByLabel("State").last().fill(e.STATE); await l.getByLabel("City").fill(e.CITY); await l.getByLabel("Building category").fill(e.CAT);
  await l.getByRole("button", { name: "Start research" }).click(); await wait(1000); const t0 = Date.now(); const done = page.locator("[data-research-report]");
  while (Date.now() - t0 < 1500000) { if (await done.count()) break; if (!/Researching/.test(await text(l))) break; await wait(4000); }
  say(Math.round((Date.now() - t0) / 1000) + " s"); say((await done.count()) ? await text(done) : (await text(l)).slice(-1500)); await shot(`r-${tag}-report`);
  if (report) writeFileSync(`${"C:/Users/arpra/claude-api-apps/apps/2026-12-28-arcazar-exit-test"}/research-${tag}.json`, JSON.stringify(report, null, 1));
  const store = page.getByRole("button", { name: "Store in your library" }); if (await store.count()) { await store.click(); await page.getByText("Stored in your library.").waitFor(); say("stored"); }
};
