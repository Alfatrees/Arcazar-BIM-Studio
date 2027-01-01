import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const ai = '[data-panel="ai"]'; await page.locator(ai).getByRole("button", { name: "Open the chat" }).click(); await wait(900); say(await names(ai), "||", (await text(ai)).slice(0, 1200)); await shot("42-chat-open");
};
