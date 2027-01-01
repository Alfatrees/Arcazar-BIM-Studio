import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  let auth = null; page.on("request", (r) => { const a = r.headers()["authorization"]; if (a) auth = a; }); await L.signIn(page, "Fault reader"); await wait(500); say("signed in", !!auth);
  const plant = async (faults) => { const r = await page.request.post(L.U + "dev/planted", { headers: { authorization: auth }, data: { faults }, timeout: 50000 }); say(faults.join(","), r.status(), (await r.text()).slice(0, 200)); return r.ok() ? (await r.json()).project : null; };
  const p = await plant([15, 12, 4, 1, 9]); if (!p) return; await page.goto(L.U + "projects/" + p); await L.ready(page); await wait(2500); await L.shelf(page, "Issues"); await wait(1500); say(p, (await text(L.left(page))).slice(0, 3500)); say(await names(L.left(page))); await shot("66-issues");
};
