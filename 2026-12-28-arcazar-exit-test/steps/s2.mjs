import * as L from "./lib.mjs";
export default async ({ page, shot, text, wait, say }) => {
  say(page.url()); const l = L.left(page); const t = await text(l); say(t.slice(0, 700)); say("BUTTONS", JSON.stringify(await l.getByRole("button").allInnerTexts()).slice(0, 1200)); await shot("s2");
};
