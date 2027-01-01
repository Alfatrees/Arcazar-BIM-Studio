import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const ai = page.locator('[data-panel="ai"]'); say("figures before", await L.figures(page)); await ai.getByRole("button", { name: "Show on the drawing: One compact house" }).click(); await wait(1500); say(await L.figures(page)); await shot("46-compact-shown");
  await ai.getByRole("button", { name: "Show on the drawing: House in a pair of elements" }).click(); await wait(1500); await shot("47-pair-shown");
  await ai.getByRole("button", { name: "Compare side by side" }).click(); await wait(1500); await shot("48-compare"); say((await names("body")).slice(-700));
};
