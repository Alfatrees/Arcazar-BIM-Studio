import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.front(page, "A", 12); await L.area(page); for (const s of "ABCD") say(await text(L.left(page).locator(`[data-side="${s}"]`)));
  await L.shelf(page, "Rules"); await wait(1000); say("RULES", await text(L.left(page))); say("USES", (await L.left(page).getByLabel(/Building use/).locator("option").allInnerTexts()).join(" ; "));
  say(await L.byelaw(page, /complex/i)); say(await text(L.left(page))); say("FOOT", await text(".foot")); await shot("08-rules");
};
