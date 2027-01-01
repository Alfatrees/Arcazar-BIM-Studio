import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const ai = page.locator('[data-panel="ai"]'); await page.getByRole("button", { name: "Close Compare options" }).click(); await ai.getByRole("button", { name: "Show on the drawing: One compact house" }).click(); await wait(800); await ai.getByRole("button", { name: "Fold the chat" }).click(); await wait(700); await shot("49-compact-folded");
  await ai.getByRole("button", { name: "Open the chat" }).click(); await wait(500);
  await ai.getByRole("button", { name: "Keep Programme of rooms" }).click(); await wait(2500); say("after keeping the programme:", (await names('[data-panel="ai"]')).slice(0, 600), "||", (await text('[data-panel="ai"]')).slice(0, 400)); say(await L.figures(page)); await shot("50-kept-programme");
};
