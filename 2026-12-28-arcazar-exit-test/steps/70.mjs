import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.signIn(page, "Exit test"); await L.openProject(page, /Plot 1 regular/); const t = async (n, f) => { try { await f(); } catch (e) { say("FAILED", n, String(e.message).slice(0, 160)); await page.keyboard.press("Escape"); } };
  await shot("n01-plan"); await t("both", async () => { await L.view(page, "both"); await shot("n02-plan-and-3d"); }); await t("four", async () => { await L.view(page, "four"); await shot("n03-four"); });
  await t("elev", async () => { await page.getByRole("button", { name: /^View: / }).click(); await page.locator('.menu [data-choice="elevation"]').click(); await wait(500); say("ELEV", await names(".menu")); await page.locator(".menu button:visible, .menu [role=menuitemradio]:visible").first().click(); await wait(1200); await shot("n04-elevation"); });
  await t("programme", async () => { await L.view(page, "programme"); await shot("n05-programme"); }); await t("plan", async () => { await L.view(page, "plan"); });
  for (const s of ["Site", "Views", "Layers", "Elements", "Rooms", "Rules", "Issues", "Reports", "Library", "Activity"]) await t(s, async () => { await L.shelf(page, s); await wait(700); await shot("n10-" + s.toLowerCase()); say(s, (await text(L.left(page))).slice(0, 260)); });
};
