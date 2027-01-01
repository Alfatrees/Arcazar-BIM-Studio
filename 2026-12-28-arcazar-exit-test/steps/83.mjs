import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.openProject(page, /All tools/); const msg = async () => (await page.locator(".status-message").allTextContents()).join(" | "); const right = page.locator('[data-panel="right"]');
  const t = async (n, f) => { try { await f(); say("ok", n); } catch (e) { say("FAILED", n, String(e.message).slice(0, 260)); await shot("zz-" + n); } await wait(300); };
  await t("floors", async () => { await L.clickAt(page, 28, 14); say("panels", await page.locator("[data-panel]").evaluateAll((x) => x.map((e) => e.dataset.panel + ":" + e.getAttribute("aria-label")).join(", "))); const f = page.getByRole("textbox", { name: "Floors", exact: true }).last(); await f.fill("2"); await f.press("Enter"); await wait(800); say(await msg()); await page.keyboard.press("Escape"); await L.concept(page, "Element"); await L.clickAt(page, 28, 14); await wait(1000); say(await msg(), await L.figures(page)); await shot("t20-element"); });
  await t("room", async () => { await L.concept(page, "Room"); await wait(400); await shot("t21-room-form"); say(await names(".frame-body, body").then((x) => x.slice(-500))); await L.clickAt(page, 12, 12); await wait(900); say(await msg()); await shot("t22-room"); });
  await t("template", async () => { await page.keyboard.press("Escape"); await L.concept(page, "Area schedule"); await wait(700); await shot("t23-schedule"); say((await text("body")).slice(0, 900)); });
};
