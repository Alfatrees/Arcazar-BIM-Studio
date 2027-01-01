import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const t = async (n, f) => { try { await f(); say("ok", n); } catch (e) { say("FAILED", n, String(e.message).slice(0, 260)); await shot("zz-" + n); } await wait(300); };
  await L.openProject(page, /All tools/); const p = page.locator('[data-panel="parameters"]'); const f0 = await L.figures(page);
  await t("move", async () => { await L.clickAt(page, 28, 14); const a = await L.at(page, 28, 14), b = await L.at(page, 33, 20); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 }); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up(); await wait(900); say((await text(p)).slice(0, 90), await L.figures(page)); });
  await t("turn", async () => { say("tools:", await names('[data-panel="parameters"]').then((x) => x.slice(0, 260))); await p.getByRole("button", { name: /Rotate|Turn/ }).first().click(); await wait(500); await shot("t40-turn"); say((await page.locator(".status-message").allTextContents()).join("|")); });
  await t("undo", async () => { await page.keyboard.press("Escape"); const u = page.getByRole("button", { name: /^Undo/ }).first(); let n = 0; while (n < 40 && !(await u.isDisabled())) { await u.click(); await wait(250); n++; } say("undone", n, await L.figures(page)); await shot("t41-all-undone"); const r = page.getByRole("button", { name: /^Redo/ }).first(); let m = 0; while (m < 40 && !(await r.isDisabled())) { await r.click(); await wait(250); m++; } say("redone", m, await L.figures(page), "before:", f0); });
  await t("reload", async () => { await page.reload(); await L.ready(page); say("reloaded", await L.figures(page)); await shot("t42-reloaded"); });
};
