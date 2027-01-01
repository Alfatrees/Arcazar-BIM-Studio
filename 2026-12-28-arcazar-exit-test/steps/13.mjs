import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const par = page.locator('[data-panel="parameters"]'); const floors = async (n) => { const f = par.getByLabel("Floors", { exact: true }).first(); await f.fill(String(n)); await f.press("Enter"); await wait(900); };
  await floors(4); const p = await L.at(page, 3, 9), q = await L.at(page, 3, 5); // 4 m to the south: its edge from y = 3 to y = -1
  await page.mouse.move(p.x, p.y); await page.mouse.down(); for (let i = 1; i <= 12; i++) { await page.mouse.move(p.x, p.y + ((q.y - p.y) * i) / 12); await wait(16); } await page.mouse.up(); await wait(1000);
  say("moved 4 m south:", await L.figures(page)); say((await text(L.left(page))).slice(0, 1500)); await shot("19-over-setback");
  const u = page.getByRole("button", { name: /^Undo/ }).first(); await u.click(); await wait(900); say("undo:", await L.figures(page));
  const e = await L.at(page, 3, 15), f = await L.at(page, 3, 19); await page.mouse.move(e.x, e.y); await page.mouse.down(); for (let i = 1; i <= 12; i++) { await page.mouse.move(e.x, e.y + ((f.y - e.y) * i) / 12); await wait(16); } await page.mouse.up(); await wait(1000); say("stretched to 16 m (80 m2 x 4 = 320):", await L.figures(page), (await text(par)).slice(0, 90)); await shot("20-stretched");
};
