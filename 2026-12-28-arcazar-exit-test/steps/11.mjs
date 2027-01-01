import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await page.keyboard.press("Escape"); await L.concept(page, "Box"); say("OPTIONS", await names("[data-plan] .plan-options").catch(() => "none")); await shot("16-box-tool");
  const o = page.locator("[data-plan] .plan-options"); for (const [n, v] of [["Width", "5"], ["Depth", "12"]]) { const f = o.getByLabel(n, { exact: true }); await f.fill(v); await f.press("Enter"); }
  await L.clickAt(page, 3, 9); await wait(800); await page.keyboard.press("Escape"); await wait(500); say("panels", await page.locator("[data-panel]").evaluateAll((a) => a.map((e) => e.dataset.panel + ":" + (e.getAttribute("aria-label") || "")).join(" ; ")));
  await shot("17-box"); say(await L.figures(page)); const r = page.locator('[data-panel="right"], [data-panel="parameters"]').first(); if (await r.count()) say(await names(r), "||", await text(r));
};
