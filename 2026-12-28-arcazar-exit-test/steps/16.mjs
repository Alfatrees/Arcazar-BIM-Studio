import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.openProject(page, /Plot 1 regular/); await L.closeLeft(page); await L.concept(page, "Box"); const o = page.locator("[data-plan] .plan-options"); for (const [n, v] of [["Width", "10"], ["Depth", "12"]]) { const f = o.getByLabel(n, { exact: true }); await f.fill(v); await f.press("Enter"); }
  await L.clickAt(page, 6, 10); await page.keyboard.press("Escape"); await wait(500); const par = page.locator('[data-panel="parameters"]'); const f = par.getByLabel("Floors", { exact: true }).first(); await f.fill("2"); await f.press("Enter"); await wait(700); await L.concept(page, "Element"); await wait(800); say(await L.figures(page));
  await L.shelf(page, "Rooms"); const l = L.left(page); await l.locator("select").first().selectOption({ label: "House, 3 bedrooms, two storeys" }); await l.getByRole("button", { name: "Use template" }).click(); await wait(1200); say((await text(l)).slice(0, 1500)); await shot("25-programme");
  await l.getByRole("tab", { name: "Room list" }).click(); await wait(500); say("ROOM LIST", (await text(l)).slice(0, 700), "||", (await names(l)).slice(0, 900));
  await page.getByRole("tab", { name: "Architecture", exact: true }).click(); await wait(400); say("ARCH", await names(".tools-row")); await L.concept(page, "Room"); await wait(500); say("status", (await page.locator(".status-message").allTextContents()).join("|"), "| options", await names("[data-plan] .plan-options").catch(() => "-")); await shot("26-room-tool");
};
