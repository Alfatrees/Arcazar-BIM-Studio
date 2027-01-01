import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.front(page, "A", 9); for (const [k, r] of [["B", "Side"], ["C", "Side"], ["D", "Rear"], ["E", "Rear"], ["F", "Side"], ["G", "Side"], ["H", "Side"]]) await L.role(page, k, r); await L.roadOf(page, "H", 6); await L.area(page, "Non-built-up area");
  say(await L.byelaw(page, /plotted single unit/i)); const r = await text(L.left(page)); say(r.slice(0, 1500)); say(((r.match(/Front setback.{0,420}/)) ?? [""])[0]); await L.closeLeft(page); await page.getByRole("button", { name: "Fit", exact: true }).click(); await wait(700); await shot("40-villa-rules"); say(await L.figures(page), page.url());
};
