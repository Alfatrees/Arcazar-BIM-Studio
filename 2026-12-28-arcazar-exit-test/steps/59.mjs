import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  let auth = null; page.on("request", (r) => { const a = r.headers()["authorization"]; if (a) auth = a; }); await page.goto(L.U); await wait(1500); const l = L.left(page); let i = 0;
  for (const set of [[3], [6], [14], [16]]) { const r = await page.request.post(L.U + "dev/planted", { headers: { authorization: auth }, data: { faults: set }, timeout: 40000 }); if (!r.ok()) { say(set.join(), r.status()); continue; } const p = (await r.json()).project; await page.goto(L.U + "projects/" + p); await wait(3500); const ok = await page.locator("[data-plan][data-ready]").count(); if (!ok) { say(set.join(), "SCREEN NOT READY:", (await text("body")).slice(0, 300)); continue; }
    await L.shelf(page, "Issues"); await wait(800); await l.getByRole("button", { name: "Look now" }).click(); await wait(4000); const row = l.getByRole("button", { name: /Issue 1, open/ }).first(); if (await row.count()) { await row.click(); await wait(600); } say("FAULT", set.join(), (await text(l)).slice(95, 700)); await shot("75-fault-" + set.join("-")); }
};
