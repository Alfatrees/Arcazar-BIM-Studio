import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const t = async (n, f) => { try { await f(); say("ok", n); } catch (e) { say("FAILED", n, String(e.message).slice(0, 200)); await shot("zz-" + n); await page.keyboard.press("Escape"); } };
  const m = page.getByRole("button", { name: "Settings, theme, help and account" }); const theme = async (n) => { if (!(await page.locator(".menu").count())) await m.click(); await page.locator(".menu").getByText(n, { exact: true }).click(); };
  await t("switch", async () => { await theme("Light"); for (const ms of [500, 1500, 3000, 6000]) { await wait(ms); await shot("n37-light-" + ms); } await page.keyboard.press("Escape"); });
  await t("imperial", async () => { await page.getByRole("button", { name: /^Units: / }).click(); await wait(500); say(await names(".menu").catch(() => "-")); await shot("n38-units-menu"); });
};
