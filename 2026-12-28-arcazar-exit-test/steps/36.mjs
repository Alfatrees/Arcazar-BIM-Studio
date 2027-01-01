import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const ai = page.locator('[data-panel="ai"]'); const b = ai.getByRole("button", { name: "Keep it all the same" }); say("QUESTION:", (await b.locator("xpath=ancestor::*[3]").innerText()).slice(-900).replace(/\s+/g, " ")); await b.scrollIntoViewIfNeeded(); await shot("51-keep-question");
};
