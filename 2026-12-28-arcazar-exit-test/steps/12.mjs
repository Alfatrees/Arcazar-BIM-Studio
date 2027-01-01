import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const par = page.locator('[data-panel="parameters"]'); await L.concept(page, "Element"); await wait(700); say("after Element:", (await text(par)).slice(0, 200), "| status", (await page.locator(".status-message").allTextContents()).join("|"));
  const floors = async (n) => { const f = par.getByLabel("Floors", { exact: true }).first(); await f.fill(String(n)); await f.press("Enter"); await wait(900); };
  await floors(4); say("4 floors:", await L.figures(page)); await floors(5); say("5 floors:", await L.figures(page));
  await L.shelf(page, "Rules"); await wait(700); say((await text(L.left(page))).slice(0, 1700)); await shot("18-five-floors");
};
