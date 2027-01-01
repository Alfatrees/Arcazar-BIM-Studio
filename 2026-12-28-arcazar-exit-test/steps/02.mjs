// E1: a project, a place found by name, the pin; signed out and in; opened again.
export default async ({ page, shot, text, names, wait, say }) => {
  await page.goto("http://localhost:4173/"); await page.getByLabel("New project name").fill("Sitting 1 real site");
  await page.getByRole("button", { name: "Create project" }).click(); await page.waitForURL(/projects\/.+/); await page.locator(".new-frame[data-shell-ready]").waitFor(); await wait(2500);
  say(page.url()); await shot("03-new-project"); say(await names("body"));
  await page.getByRole("tab", { name: "Site", exact: true }).click(); await wait(400); say("TOOLS", await names(".tools-row"));
  await page.locator(".rail").getByRole("button", { name: /^Site/ }).click(); await wait(600); say("LEFT", await names('[data-panel="left"]')); await shot("04-site-panel");
};
