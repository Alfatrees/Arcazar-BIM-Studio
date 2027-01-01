import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const a = '[data-panel="ai"]', ai = page.locator(a), f = ai.getByRole("textbox", { name: /Ask Arcazar AI/ }).or(ai.getByRole("combobox", { name: /Ask Arcazar AI/ })).first();
  await f.fill("Make two options for this villa from its programme. The house should not be much bigger than the rooms need: a larger ground floor and smaller floors above, set back for terraces. Leave the garden side open and keep the cars near the front road."); await f.press("Enter"); await wait(4000);
  const t0 = Date.now(); let last = ""; while (Date.now() - t0 < 1200000) { const s = await text(a).catch(() => ""); if (/Ready for you to choose|Stopped|Failed|could not/.test(s.slice(0, 200)) || !/Working/.test(s.slice(0, 40))) break; last = s; await wait(4000); }
  say(Math.round((Date.now() - t0) / 1000) + " s"); say(await names(a), "||", await text(a)); await shot("55-second-run");
};
