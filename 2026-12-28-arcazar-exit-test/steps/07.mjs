import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.newProject(page, "From a survey"); await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator(".tools-row").getByRole("button", { name: "Import a DXF plot" }).click(); await wait(500); say(await names(L.left(page)));
  await page.locator('input[type="file"]').first().setInputFiles("C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/tests/dxf/public-survey.dxf"); await wait(1500);
  say(await text(L.left(page))); await shot("11-dxf");
  const a = L.left(page).getByRole("button", { name: /^(Apply|Use)/ }).first(); if (await a.count()) { say("apply enabled", await a.isEnabled()); await a.click().catch((e) => say(String(e).slice(0, 200))); await wait(1200); } say(await text(L.left(page))); await shot("12-dxf-plot");
};
