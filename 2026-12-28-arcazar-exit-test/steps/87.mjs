import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const i = page.getByLabel("Ask Arcazar AI, or find a tool").first(); await i.click(); await page.keyboard.type("section"); await wait(700); await shot("c01-find");
  await page.keyboard.press("Control+A"); await page.keyboard.type("How large is the L-shaped element, and how much of the plot does it cover?"); await page.keyboard.press("Enter");
  for (let k = 0; k < 45; k++) { await wait(1000); if (k === 4) await shot("c02-thinking"); if (k > 5 && !(await page.getByRole("button", { name: /^Stop/ }).count())) { say("seconds", k); break; } }
  await shot("c03-answer"); say((await text(page.locator('[data-panel="ai"]'))).slice(-1200));
};
