import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const t = async (n, f) => { try { await f(); say("ok", n); } catch (e) { say("FAILED", n, String(e.message).slice(0, 260)); await shot("zz-" + n); } await wait(300); };
  await L.openProject(page, /All tools/); const ai = page.locator('[data-panel="ai"]');
  await t("find", async () => { const i = page.getByPlaceholder(/Ask Arcazar AI/).or(page.getByRole("textbox", { name: /Ask Arcazar AI/ })).first(); if (!(await i.count())) await page.getByRole("button", { name: /Ask Arcazar AI/ }).first().click(); await wait(500); say(await names("body").then((x) => x.slice(-420))); await page.keyboard.type("section"); await wait(700); await shot("c01-find"); });
  await t("ask", async () => { await page.keyboard.press("Control+A"); await page.keyboard.type("How large is the L-shaped element, and how much of the plot does it cover?"); await page.keyboard.press("Enter"); for (let i = 0; i < 40; i++) { await wait(1000); if (i === 4) await shot("c02-thinking"); if (i > 5 && !(await page.getByRole("button", { name: /^Stop/ }).count())) break; } await shot("c03-answer"); say((await text("body")).slice(-900)); });
};
