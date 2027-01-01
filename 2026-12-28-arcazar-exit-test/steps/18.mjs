import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const st = async () => (await page.locator(".status-message").allTextContents()).join("|"); const o = page.locator("[data-plan] .plan-options"); const arch = async (n) => { await page.getByRole("tab", { name: "Architecture", exact: true }).click(); await page.locator(".tools-row").getByRole("button", { name: n, exact: true }).click(); await wait(400); };
  await arch("Grid"); await o.getByLabel("Bays across").fill("5, 5"); await o.getByLabel("Bays along").fill("6, 6"); await L.clickAt(page, 6, 10); await wait(600); say("grid:", await st()); await shot("29-grid");
  const room = async (type, a, b) => { await arch("Rooms and areas"); await o.getByLabel("Room type").selectOption({ label: type }); await L.clickAt(page, ...a); await L.clickAt(page, ...b); await wait(700); say(type, "|", await st(), "|", (await text('[data-panel="parameters"]').catch(() => "-")).slice(0, 160)); };
  await room("Living room", [1.1, 4.1], [5.9, 9.9]); await room("Kitchen", [6.1, 4.1], [10.9, 9.9]); await room("Bedroom", [1.1, 10.1], [5.9, 15.9]); await page.keyboard.press("Escape"); await wait(400); await shot("30-rooms");
  await L.shelf(page, "Rooms"); const l = L.left(page); await l.getByRole("tab", { name: "Area schedule" }).click(); await wait(500); say((await text(l)).slice(0, 1600)); say(await L.figures(page)); await shot("31-schedule");
};
