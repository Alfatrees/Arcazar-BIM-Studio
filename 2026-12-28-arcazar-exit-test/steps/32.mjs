import fs from "node:fs";
export default async ({ page, shot, text, names, wait, say }) => {
  const ai = page.locator('[data-panel="ai"]'); const f = ai.getByRole("textbox", { name: /Ask Arcazar AI/ }).or(ai.getByRole("combobox", { name: /Ask Arcazar AI/ })).first();
  await f.fill(fs.readFileSync("C:/Users/arpra/claude-api-apps/apps/2026-12-25-arcazar-review/agent-runs/villa/request.md", "utf8").trim()); await wait(500); await shot("43-brief-typed"); say((await names('[data-panel="ai"]')).slice(-300));
  await f.press("Enter"); const t0 = Date.now(); while (Date.now() - t0 < 25000) { await wait(8000); say(Math.round((Date.now() - t0) / 1000) + " s", (await text('[data-panel="ai"]')).slice(-500)); } await shot("44-run-started");
};
