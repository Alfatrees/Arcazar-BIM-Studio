import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.newProject(page, "Outside the database, Jaipur"); await L.pin(page, 26.9124, 75.7873); await L.shelf(page, "Rules"); await wait(1500); const l = L.left(page); say((await text(l)).slice(0, 700)); 
  const s = l.locator("details.rules-own summary"); if (!(await l.getByLabel("City").isVisible().catch(() => false))) await s.click();
  await l.getByLabel("State").last().fill("Rajasthan"); await l.getByLabel("City").fill("Jaipur"); await l.getByLabel("Building category").fill("Residential plotted house"); await shot("63-research-form"); await l.getByRole("button", { name: "Start research" }).click(); await wait(1000);
  const t0 = Date.now(); const done = page.locator("[data-research-report]"); while (Date.now() - t0 < 1500000) { const x = await text(l); if (await done.count() || !/Researching/.test(x)) break; await wait(4000); }
  say(Math.round((Date.now() - t0) / 1000) + " s", (await text(l)).slice(-5000)); await shot("64-research-report");
};
