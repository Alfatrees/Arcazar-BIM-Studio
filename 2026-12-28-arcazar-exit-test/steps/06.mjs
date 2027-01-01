import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.newProject(page, "Traced on the map"); await L.pin(page, 26.8508, 80.9993);
  await page.locator(".tools-row").getByRole("button", { name: "Trace on the map" }).click(); await wait(800);
  const foot0 = await text(".foot"); say(foot0); const b = await page.locator("[data-plan]").boundingBox(); say(JSON.stringify(b));
  const cx = b.x + b.width / 2 + 150, cy = b.y + 330; const pts = [[cx - 60, cy + 45], [cx + 60, cy + 45], [cx + 60, cy - 45], [cx - 60, cy - 45]];
  for (const [x, y] of pts) { await page.mouse.move(x, y); await page.mouse.click(x, y); await wait(250); }
  await page.keyboard.press("Enter"); await wait(600); say(await text(L.left(page))); await shot("09-trace");
  const a = L.left(page).getByRole("button", { name: "Apply", exact: true }); if (await a.count() && await a.isEnabled()) { await a.click(); await wait(1000); } say(await text(L.left(page))); await shot("10-traced");
  say(await page.locator("[data-plan]").evaluate((e) => JSON.stringify(e.dataset)));
};
