import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.signIn(page, "Exit test"); say((await text("body")).slice(0, 700)); await L.openProject(page, /Plot 1 regular/); say("after restart:", await L.figures(page));
  await L.openProject(page, /Villa on the corner plot/); say(await L.figures(page));
  const k = page.getByText("Ask Arcazar AI, or find a tool"); await page.locator(".ask textarea, .ask input, textarea").first().click().catch((e) => say("no field:" + String(e).slice(0, 100))); await wait(700); say(await names('[data-panel="ai"]').catch(() => "-"), "||", (await text('[data-panel="ai"]').catch(() => "-")).slice(0, 900)); await shot("41-chat");
};
