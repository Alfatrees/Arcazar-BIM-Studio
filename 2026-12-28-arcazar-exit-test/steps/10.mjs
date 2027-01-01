import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.openProject(page, /Plot 4 narrow/); await page.keyboard.press("Escape"); const cl = L.left(page).getByRole("button", { name: /^Close/ }); if (await cl.count()) await cl.first().click();
  await page.getByRole("tab", { name: "Concept", exact: true }).click(); await page.locator(".tools-row").getByRole("button", { name: "Element", exact: true }).click(); await wait(500);
  await shot("15-element-tool"); say("OPTIONS", await names("[data-plan] .plan-options").catch((e) => "none"), "| status", (await page.locator(".status-message").allTextContents()).join("|"));
  say("body", (await names("body")).slice(-900));
};
