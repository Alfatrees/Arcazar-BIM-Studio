import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await page.goto(L.U); await L.openProject(page, /Plot 1 regular/); const last = async () => { await L.shelf(page, "Activity"); await wait(900); return (await text(L.left(page))).slice(-420); }; say("ACTIVITY:", await last());
  const u = page.getByRole("button", { name: /^Undo/ }).first(), r = page.getByRole("button", { name: /^Redo/ }).first(); say("undo:", await u.getAttribute("aria-label"), await u.getAttribute("title"), "| redo:", await r.getAttribute("aria-label"), "grey:", await r.isDisabled()); if (!(await r.isDisabled())) { await r.click(); await wait(1200); say("after redo:", await L.figures(page), await last()); } await shot("n44-activity");
};
