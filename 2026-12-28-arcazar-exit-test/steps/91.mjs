import * as L from "./lib.mjs";
export default async ({ page, say, wait }) => {
  const seen = []; page.on("response", async (r) => { if (/agent|runs|talk/.test(r.url())) { try { seen.push(r.url().split("/api/").pop().slice(0, 90) + " => " + (await r.text()).slice(0, 2600)); } catch {} } });
  await L.openProject(page, /Plot 1 regular/); await page.getByRole("button", { name: "Open the chat" }).click(); await wait(2500); const h = page.getByRole("button", { name: /Earlier work/ }).first(); if (await h.count()) { await h.click(); await wait(1500); } for (const s of seen) if (/living room/.test(s)) say(s);
};
