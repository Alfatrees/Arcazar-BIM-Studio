import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.signIn(page, "Exit test"); say(await text("main")); await L.openProject(page, /Sitting 1 real site/);
  await L.shelf(page, "Site"); say(await text(L.left(page)));
  say("FORM", (await L.sides(page, [12, 25, 12, 25], [90, 90, 90, 90])).slice(0, 900)); say(await text(L.left(page))); await shot("07-plot");
  const pl = page.locator("[data-plan]"); say("letters", await pl.getByRole("button", { name: /Side/ }).evaluateAll((a) => a.map((e) => e.getAttribute("aria-label") || e.innerText).join(" ; ")));
};
