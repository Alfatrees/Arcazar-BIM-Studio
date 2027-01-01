import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  for (const n of [/Plot 5 large/]) {
    await page.goto(L.U); await page.waitForTimeout(700); const all = page.getByRole("link", { name: n }).or(page.getByRole("button", { name: n })); say("projects of that name", await all.count()); for (const i of [0, 1]) { await page.goto(L.U); await page.waitForTimeout(700); await all.nth(i).click(); await page.waitForURL(/projects\/.+/); await L.ready(page); await L.shelf(page, "Rules"); await wait(1200); if (await L.left(page).getByRole("button", { name: /Questions of the bye-law/ }).count()) break; } await L.shelf(page, "Rules"); await wait(1200); const l = L.left(page);
    const lim = async () => (await text(l)).match(/Built-up area 0.00 m² of [\d.,]+ m²/)?.[0];
    const a = await lim(); await l.getByRole("button", { name: /Questions of the bye-law/ }).click(); await wait(400);
    await l.getByRole("button", { name: /How the floor area ratio is worked/ }).click(); await wait(400); if (n.source.includes("2")) { say(await names(l)); }
    const s = l.locator("select:visible", { hasText: "one row below" }).first(); await s.selectOption({ index: (await s.locator("option").allInnerTexts()).findIndex((x) => /one row below/.test(x)) });
    await l.getByLabel(/^Source/).first().fill("Trial in the exit test, not an answer of the authority"); await l.getByRole("button", { name: "Save the answer" }).first().click(); await wait(1500);
    const b = await lim(); if (n.source.includes("2")) await shot("14-other-reading"); await page.getByRole("button", { name: /^Undo/ }).first().click(); await wait(1200); say(n.source, "|", a, "| other reading:", b, "| after undo:", await lim());
  }
};
