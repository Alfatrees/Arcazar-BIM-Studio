import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.openProject(page, /Plot 2 corner/); await L.shelf(page, "Rules"); await wait(1500); const l = L.left(page);
  const v = l.getByRole("button", { name: /^Front setback/ }).last(); say("value button", await v.count()); if (await v.count()) { await v.click(); await wait(800); }
  await shot("13-value"); say("links", await l.locator("a:visible").evaluateAll((a) => a.map((e) => e.innerText.trim() + " -> " + e.href).join(" ; ").slice(0, 1200)));
  say(((await text(l)).match(/Values \d+ values are.{0,900}/) ?? [""])[0]);
  for (const s of await l.locator("summary").all()) { await s.click(); } await wait(400); say(((await text(l)).match(/Not checked by this sheet.{0,3500}/) ?? [""])[0]);
};
