import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const par = page.locator('[data-panel="parameters"]'); const f = par.getByLabel("Floors", { exact: true }).first(); await f.fill("4"); await f.press("Enter"); await wait(900); say("4 floors", await L.figures(page));
  await page.getByRole("button", { name: /^View: / }).click(); await page.locator('.menu [data-choice="plan"]').click(); await wait(800);
  await L.shelf(page, "Rooms"); await wait(600); say("ROOMS", await names(L.left(page)), "||", (await text(L.left(page))).slice(0, 900)); await shot("23-rooms");
  await L.shelf(page, "Reports"); await wait(800); say("REPORTS", await names(L.left(page)), "||", (await text(L.left(page))).slice(0, 900)); await shot("24-reports");
};
