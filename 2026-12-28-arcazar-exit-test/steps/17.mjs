import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await page.keyboard.press("Escape"); await L.closeLeft(page); const st = async () => (await page.locator(".status-message").allTextContents()).join("|"); const opt = "[data-plan] .plan-options";
  await page.getByRole("tab", { name: "Architecture", exact: true }).click(); await page.locator(".tools-row").getByRole("button", { name: "Grid", exact: true }).click(); await wait(600); say("GRID", await st(), "|", await names(opt).catch(() => "-"), "|", await text(opt).catch(() => "-")); await shot("27-grid-tool");
  await page.locator(".tools-row").getByRole("button", { name: "Rooms and areas", exact: true }).click(); await wait(600); say("ROOMS", await st(), "|", await names(opt).catch(() => "-"), "|", (await text(opt).catch(() => "-")).slice(0, 300)); await shot("28-rooms-tool");
};
