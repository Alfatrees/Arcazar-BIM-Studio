import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.closeLeft(page); const a = '[data-panel="ai"]', ai = page.locator(a); await ai.getByRole("button", { name: "Earlier work" }).click(); await wait(900); say((await names("body")).slice(-900)); say((await text(a)).slice(0, 900)); await shot("54-earlier");
};
