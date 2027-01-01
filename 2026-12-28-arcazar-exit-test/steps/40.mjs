import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const a = '[data-panel="ai"]', ai = page.locator(a);
  await ai.getByRole("button", { name: /^Keep Wide/ }).click(); await wait(3000); say("folded:", await names(a), "||", (await text(a)).slice(0, 500)); const all = ai.getByRole("button", { name: "Keep it all the same" }); if (await all.count()) { await all.click(); await wait(3000); }
  say("kept:", await L.figures(page)); await shot("57-wide-kept"); await page.getByRole("button", { name: /^View: / }).click(); await page.locator('.menu [data-choice="3d"]').click(); await wait(1800); await shot("58-wide-3d");
  await page.getByRole("button", { name: /^View: / }).click(); await page.locator('.menu [data-choice="plan"]').click(); await wait(500); await page.getByRole("button", { name: /^Undo/ }).first().click(); await wait(1500); say("undo:", await L.figures(page)); await page.getByRole("button", { name: /^Redo/ }).first().click(); await wait(1500); say("redo:", await L.figures(page)); say("problems", (await page.locator("[role=alert],[role=status]").allTextContents()).join(" | ").slice(0, 300));
};
