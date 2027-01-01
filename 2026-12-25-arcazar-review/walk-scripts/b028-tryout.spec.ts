/** B0.28 V11: Claude's try-out, on a building made on the screen. Copied into tests/screens to run. */
import { test, type Page } from "@playwright/test";
import { ask, blockOnScreen, clickAt, openPlan } from "../canvas.js";
import { toNewScreen } from "../workspace.js";
import type { View } from "../../src/state/generated/core-api.js";
const OUT = "../../../2026-12-25-arcazar-review/B0.28";
test("walk", async ({ page }) => {
  test.setTimeout(300_000);
  page.setDefaultTimeout(8000);
  const wrong: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") wrong.push(m.text()); });
  page.on("pageerror", (e) => wrong.push(e.message));
  let n = 0;
  const shot = async (name: string) => { await page.waitForTimeout(500); n += 1; await page.screenshot({ path: `${OUT}/try-${String(n).padStart(2, "0")}-${name}.png` }); };
  const step = async (name: string, f: () => Promise<void>) => {
    try { await f(); console.log("OK   " + name); } catch (e) { console.log("FAIL " + name + " " + String(e).slice(0, 400)); }
    await shot(name);
    console.log("     status: " + (await page.locator(".status-message").allTextContents()).join(" | "));
  };
  await openPlan(page);
  await blockOnScreen(page, [9, 10], 2, { width: "10", depth: "8" });
  await clickAt(page, [26, 36]);
  await page.waitForFunction(() => window.arcazar?.selection() == null || window.arcazar.selection() === "site");
  await page.evaluate(() => window.arcazar?.selection());
  await blockOnScreen(page, [18, 26], 4, { width: "14", depth: "10" });
  await toNewScreen(page);
  const btn = page.getByRole("button", { name: /^View: / });
  const menu = async (...p: string[]) => { await btn.click(); for (const x of p) await page.locator(`.menu [data-choice="${x}"]`).click(); };
  const panels = page.getByRole("navigation", { name: "Panels" });
  const shelf = (p: Page, k: string) => p.locator(`[data-shelf="${k}"]`);
  const views = () => ask<View[]>(page, "views");
  await step("start", async () => {});
  const e = (await views()).filter((v) => v.kind === "elevation");
  await step("elevation", () => menu("elevation", e[0]?.key ?? ""));
  await step("section-drawn", async () => { await menu("section", "draw-section"); await clickAt(page, [15, 2]); await clickAt(page, [15, 38]); });
  await step("section-opened", async () => { const s = (await views()).find((v) => v.kind === "section"); await menu("section", s?.key ?? ""); });
  await step("four", () => menu("four"));
  await step("four-chosen", async () => { await page.locator('[data-window="elevation"] .drawn-area').first().click({ force: true }); console.log("     chosen: " + String(await page.evaluate(() => window.arcazar?.selection()))); });
  await step("four-floors", async () => { const f = page.getByLabel("Floors at the model", { exact: true }).first(); await f.fill("5"); await f.press("Enter"); });
  await step("four-full", () => page.locator('[data-quarter="1"]').getByRole("button", { name: /full/i }).first().click());
  await step("plan-upper", async () => { const p = (await views()).filter((v) => v.kind === "plan"); console.log(p.map((x) => `${x.name} ${String(x.up)}`).join(", ")); await menu("plans", p.at(-1)?.key ?? ""); });
  await step("layers", async () => { await panels.getByRole("button", { name: "Layers" }).click(); });
  await step("layers-lock", async () => { await shelf(page, "layers").getByRole("button", { name: "Elements", exact: true }).click(); await shelf(page, "layers").getByRole("button", { name: "Lock", exact: true }).click(); await page.waitForTimeout(400); await clickAt(page, [18, 26]); });
  await step("layers-3d-faint", async () => { await menu("look-from", "right"); await shelf(page, "layers").getByRole("button", { name: "Faint", exact: true }).click(); });
  await step("layers-3d-hidden", async () => { await shelf(page, "layers").getByRole("button", { name: "Show Elements" }).click(); });
  await step("box-on-locked", async () => { const p = (await views()).filter((v) => v.kind === "plan"); await menu("plans", p[0]?.key ?? ""); await page.getByRole("button", { name: "Element", exact: true }).first().click(); await clickAt(page, [25, 8]); });
  await step("draw-on-locked", async () => {
    await page.keyboard.press("Escape");
    const l = shelf(page, "layers");
    await l.getByRole("button", { name: "Bubbles and boxes", exact: true }).click();
    await l.getByRole("button", { name: "Lock", exact: true }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Box", exact: true }).first().click();
    await clickAt(page, [25, 8]);
  });
  await step("views-panel", async () => { await page.keyboard.press("Escape"); await panels.getByRole("button", { name: "Views" }).click(); });
  await step("undo-all", async () => { for (let i = 0; i < 6; i++) { await page.getByRole("button", { name: /^Undo/ }).first().click(); await page.waitForTimeout(250); } });
  console.log("ERRORS " + JSON.stringify(wrong));
});
