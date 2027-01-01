import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.openProject(page, /All tools/); await L.closeLeft(page); const msg = async () => (await page.locator(".status-message").allTextContents()).join(" | ");
  const t = async (n, f) => { try { await f(); say("ok", n); } catch (e) { say("FAILED", n, String(e.message).slice(0, 220)); await shot("zz-" + n); } await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(300); };
  await t("bubble", async () => { await L.concept(page, "Bubble"); say(await msg()); await L.clickAt(page, 12, 12); await L.clickAt(page, 16, 12); await wait(700); say(await msg()); await shot("t01-bubble"); });
  await t("free", async () => { await L.concept(page, "Free shape"); say(await msg()); for (const [x, y] of [[25, 10], [40, 10], [40, 18], [32, 18], [32, 26], [25, 26]]) await L.clickAt(page, x, y); await page.keyboard.press("Enter"); await wait(900); say(await msg()); await shot("t02-free"); });
  await t("corner", async () => { await L.concept(page, "Move a corner"); say(await msg()); await L.clickAt(page, 28, 12); await wait(400); const a = await L.at(page, 40, 10), b = await L.at(page, 44, 10); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, a.y, { steps: 4 }); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up(); await wait(900); say(await msg()); await shot("t03-corner"); });
  await t("element", async () => { await L.concept(page, "Element"); say(await msg()); await L.clickAt(page, 28, 14); await wait(900); say(await msg()); await shot("t04-element"); });
  await t("room", async () => { await L.concept(page, "Room"); say(await msg()); await L.clickAt(page, 12, 12); await wait(900); say(await msg()); await shot("t05-room"); });
  say(await L.figures(page));
};
