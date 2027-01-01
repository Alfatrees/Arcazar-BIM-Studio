import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const u = L.U + "projects/a6093b3c12194449b2e106b051acce0a"; await L.signIn(page, "Second person"); say("their list:", (await text("body")).slice(0, 160)); await page.goto(u); await wait(2500); say("the address, second person:", (await text("body")).slice(0, 300)); await shot("65-second-person");
  const ans = await page.evaluate(async (id) => { const out = {}; for (const p of [`/api/v1/projects/${id}`, `/api/v1/projects/${"0".repeat(32)}`]) { const r = await fetch(p); out[p.slice(-6)] = r.status + " " + (await r.text()).slice(0, 160); } return JSON.stringify(out); }, "a6093b3c12194449b2e106b051acce0a"); say("without a sign-in:", ans);
  await L.signIn(page, "Exit test"); await page.goto(u); await L.ready(page); say("first person again:", await L.figures(page));
};
