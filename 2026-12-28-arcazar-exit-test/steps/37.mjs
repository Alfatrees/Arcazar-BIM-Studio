import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const ai = page.locator('[data-panel="ai"]'); await ai.getByRole("button", { name: "Keep it all the same" }).click(); await wait(3500); say((await names('[data-panel="ai"]')).slice(0, 500), "||", (await text('[data-panel="ai"]')).slice(0, 700)); say(await L.figures(page)); await shot("52-kept");
  await L.shelf(page, "Rooms"); await wait(700); const s = await text(L.left(page)); say(s.slice(0, 200), "...", s.slice(-500)); await shot("53-programme-kept");
};
