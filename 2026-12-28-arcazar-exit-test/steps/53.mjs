import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const l = L.left(page); let n = 0;
  for (const t of [/The plot boundary is not closed/, /A1 stands in nothing/, /A bye-law value is not as/, /The report shows a figure/, /The elements table does not/]) {
    const row = l.getByRole("button", { name: t }); if (await row.count() && !(await l.getByRole("button", { name: "Fix and report" }).count())) await row.first().click(); else if (await row.count()) await row.first().click().catch(() => {}); await wait(600);
    const f = l.getByRole("button", { name: "Fix and report" }); if (!(await f.count())) { say(String(t), "NO FIX BUTTON", (await text(l)).slice(60, 500)); continue; }
    await f.click(); await wait(1500); const k = page.getByRole("button", { name: /^Keep/ }); await k.first().waitFor({ timeout: 8000 }).catch(() => {}); say("----", String(t), "|", (await text(l)).slice(75, 700)); if (n++ === 0) await shot("68-repair-card"); if (await k.count()) { await k.first().click(); await wait(2500); } say("after:", (await text(l)).slice(75, 330));
  }
  await shot("69-after-repairs");
};
