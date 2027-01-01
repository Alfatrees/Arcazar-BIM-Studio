import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await page.keyboard.press("Escape"); await L.shelf(page, "Reports"); const l = L.left(page); const t0 = Date.now(); await l.getByRole("button", { name: "Make report" }).click();
  const get = l.getByRole("button", { name: /PDF|Download|Save/i }).or(l.getByRole("link", { name: /PDF|Download|Save/i })).first(); await get.waitFor({ timeout: 45000 }); say("made in", Date.now() - t0, "ms"); say(await names(l), "||", (await text(l)).slice(0, 700)); await shot("35-report");
  const d = page.waitForEvent("download", { timeout: 15000 }).catch(() => null); await get.click(); const f = await d; if (f) { await f.saveAs("C:/Users/arpra/claude-api-apps/apps/2026-12-28-arcazar-exit-test/report-plot-1.pdf"); say("saved", f.suggestedFilename()); } else { say("no download; pages:", page.context().pages().map((p) => p.url()).join(" ")); }
};
