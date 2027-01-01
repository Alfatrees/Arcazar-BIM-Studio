import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await page.keyboard.press("Escape"); await L.closeLeft(page); for (let i = 0; i < 4; i++) { await page.getByRole("button", { name: /^Undo/ }).first().click(); await wait(500); } await shot("32-after-undo");
  const o = page.locator("[data-plan] .plan-options"); const arch = async (n) => { await page.getByRole("tab", { name: "Architecture", exact: true }).click(); await page.locator(".tools-row").getByRole("button", { name: n, exact: true }).click(); await wait(400); };
  await arch("Grid"); await o.getByLabel("Bays across").fill("5, 5"); await o.getByLabel("Bays along").fill("6, 6"); await L.clickAt(page, 1.02, 4.02); await wait(700);
  const room = async (type, a, b) => { await arch("Rooms and areas"); await o.getByLabel("Room type").selectOption({ label: type }); await L.clickAt(page, ...a); await L.clickAt(page, ...b); await wait(700); say(type, "|", (await text('[data-panel="parameters"]').catch(() => "-")).slice(0, 70)); };
  await room("Living room", [1.1, 4.1], [5.9, 9.9]); await room("Kitchen", [6.1, 4.1], [10.9, 9.9]); await room("Bedroom", [1.1, 10.1], [5.9, 15.9]); await page.keyboard.press("Escape"); await wait(400); await shot("33-rooms-corner");
  await L.shelf(page, "Issues"); await wait(600); say("ISSUES", (await text(L.left(page))).slice(0, 700)); await shot("34-issues");
};
