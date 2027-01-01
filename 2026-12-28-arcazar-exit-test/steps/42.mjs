import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const a = '[data-panel="ai"]', ai = page.locator(a); const open = async () => { const o = ai.getByRole("button", { name: "Open the chat" }); if (await o.count()) await o.click(); await wait(500); };
  await open(); await ai.getByRole("button", { name: "Earlier work" }).click(); await wait(700); await ai.getByRole("button", { name: "Go back to the earlier option" }).click(); await wait(2500); say("back:", await L.figures(page), "||", (await text(a)).slice(0, 500), "||", await names(a)); await shot("59-gone-back");
};
