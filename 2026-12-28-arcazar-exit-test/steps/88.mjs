import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.openProject(page, /Plot 1 regular/); const i = page.getByLabel("Ask Arcazar AI, or find a tool").first(); const ai = page.locator('[data-panel="ai"]');
  const ask = async (q, n, stopAt) => { await i.click(); await page.keyboard.press("Control+A"); await page.keyboard.type(q); await page.keyboard.press("Enter"); let k = 0; for (; k < 45; k++) { await wait(1000); const s = page.getByRole("button", { name: /^Stop/ }); if (k === stopAt && (await s.count())) { await s.first().click(); say("stopped at", k); } if (k > 5 && !(await s.count())) break; } await shot(n); say(n, "seconds", k, (await text(ai)).slice(-900)); };
  await ask("How large is the living room, and what share of the ground floor is it?", "c04-question"); await ask("Make three options for a house of 4 floors", "c05-stopped", 4);
};
