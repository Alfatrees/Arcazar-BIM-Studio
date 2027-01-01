import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.closeLeft(page); for (const tab of ["Structure", "Annotate", "Analyze", "Render", "View", "Manage"]) { await page.getByRole("tab", { name: tab, exact: true }).click(); await wait(400); say(tab, (await names(".tools-row")).slice(0, 700)); } await shot("n20-manage");
  await page.locator(".top button, header button").last().click(); await wait(1000); say("SETTINGS", page.url(), (await names("body")).slice(0, 1200)); await shot("n21-settings");
};
