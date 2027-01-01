import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const a = '[data-panel="ai"]', ai = page.locator(a); const f = ai.getByRole("textbox", { name: /Ask Arcazar AI/ }).or(ai.getByRole("combobox", { name: /Ask Arcazar AI/ })).first();
  const before = await L.figures(page); await f.fill("Make one option with the biggest building the base floor area ratio allows."); await f.press("Enter"); await wait(4000); const t0 = Date.now(); while (Date.now() - t0 < 600000 && /Working/.test((await text(a).catch(() => "Working")).slice(0, 40))) await wait(3000);
  say(Math.round((Date.now() - t0) / 1000) + " s", (await text(a)).slice(0, 2500)); await shot("60-biggest"); await ai.getByRole("button", { name: "Discard all" }).first().click(); await wait(2000); const y = ai.getByRole("button", { name: "Discard all the same" }); say("asks?", await y.count()); if (await y.count()) { await y.click(); await wait(2000); } say("before", before, "| after discard", await L.figures(page), "||", (await text(a)).slice(0, 300)); await shot("61-discarded");
};
