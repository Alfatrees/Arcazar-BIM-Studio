import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.openProject(page, /Sitting 1 real site/); await L.shelf(page, "Site"); const c = L.left(page).getByLabel(/Circle rate/); await c.fill("30000"); await c.press("Enter"); await wait(600); await L.closeLeft(page);
  await L.concept(page, "Box"); const o = page.locator("[data-plan] .plan-options"); for (const [n, v] of [["Width", "8"], ["Depth", "15"]]) { const f = o.getByLabel(n, { exact: true }); await f.fill(v); await f.press("Enter"); }
  await L.clickAt(page, 6, 13); await page.keyboard.press("Escape"); await wait(500);
  const par = page.locator('[data-panel="parameters"]'); const f = par.getByLabel("Floors", { exact: true }).first(); await f.fill("5"); await f.press("Enter"); await wait(800);
  await L.concept(page, "Element"); await wait(900); say((await text(par)).slice(0, 250)); say(await L.figures(page));
  await L.shelf(page, "Rules"); await wait(800); const r = await text(L.left(page)); say(r.slice(0, 200), "...", r.slice(r.indexOf("Limits Ground") > 0 ? r.indexOf("Limits Ground") : r.indexOf("Limits "), r.indexOf("Questions of"))); await shot("21-purchase");
  await L.closeLeft(page); await page.getByRole("button", { name: /^View: / }).click(); await wait(300); say("VIEWS", await page.locator(".menu [data-choice]").evaluateAll((a) => a.map((e) => e.dataset.choice + "=" + e.innerText).join(" ; "))); await page.locator('.menu [data-choice="3d"], .menu [data-choice="look-from"]').first().click(); await wait(1500); await shot("22-3d-menu");
};
