import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.closeLeft(page); await page.getByRole("button", { name: /^View: / }).click(); await page.locator('.menu [data-choice="3d"]').click(); await wait(1500);
  await page.evaluate(() => { window.__f = []; let l = performance.now(); const k = (n) => { window.__f.push(n - l); l = n; window.__r = requestAnimationFrame(k); }; window.__r = requestAnimationFrame(k); });
  await page.mouse.move(300, 600); await page.mouse.down(); for (let i = 1; i <= 90; i++) { await page.mouse.move(300 + i * 3, 600 - i); await wait(16); } await page.mouse.up();
  say("orbit frames", await page.evaluate(() => { cancelAnimationFrame(window.__r); const f = window.__f.slice(2).sort((a, b) => a - b); return JSON.stringify({ n: f.length, median: f[f.length >> 1], p95: f[Math.floor(f.length * 0.95)], worst: f.at(-1) }); })); await shot("36-3d-rooms"); say(await L.figures(page));
  await page.getByRole("button", { name: /^View: / }).click(); await page.locator('.menu [data-choice="plan"]').click();
};
