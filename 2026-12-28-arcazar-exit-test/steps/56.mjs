import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  let auth = null; page.on("request", (r) => { const a = r.headers()["authorization"]; if (a) auth = a; }); await page.reload(); await L.ready(page); const l = L.left(page);
  for (const set of [[1], [15, 12, 4, 1]]) { const r = await page.request.post(L.U + "dev/planted", { headers: { authorization: auth }, data: { faults: set }, timeout: 50000 }); const p = (await r.json()).project; let bad = 0; const h = () => { bad++; }; page.on("pageerror", h);
    await page.goto(L.U + "projects/" + p); await L.ready(page); await L.shelf(page, "Issues"); await wait(1500); await l.getByRole("button", { name: /The plot boundary is not closed/ }).click(); await wait(500); await l.getByRole("button", { name: "Fix and report" }).click(); const k = page.getByRole("button", { name: /^Keep/ }).first(); await k.waitFor(); await wait(800); await k.click(); await wait(4000); say(set.join(","), "core errors:", bad, "| screen lost:", !(await page.locator("[data-plan]").count())); page.off("pageerror", h); }
};
