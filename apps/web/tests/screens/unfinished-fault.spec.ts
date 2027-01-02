/**
 * B0.19 V9 (R11): a site form that fails while it holds typed values leaves no record of them,
 * so the tool waiting in the queue is armed and the rest of the screen goes on. The fault is
 * planted through the session setting `arcazar.plant` (a test build only), so this file stands
 * apart from the try-out paths (D-131 item 8).
 */
import { expect, test, type Page } from "@playwright/test";
import { clickAt, openPlan, screenOf, useTool } from "../canvas.js";
import { inStep } from "../session.js";
import { openSite, typePin, useSiteTool } from "../site.js";

const status = (page: Page) => page.locator("[data-status-message]");
const toolButton = (page: Page, name: string) =>
  page.locator('[data-bar="tools"]').getByRole("button", { name, exact: true });

/** Opens the site with its pin set and Sides and angles armed, with side 1's length typed. */
async function typedSide(page: Page): Promise<void> {
  await openSite(page);
  await typePin(page, "26.8467", "80.9462");
  await useSiteTool(page, "Sides and angles");
  await page.locator('[data-panel="site"]').getByLabel("Side 1 length").fill("10");
}

test("V9: a form that fails while holding typed values leaves no record; the queue moves on", async ({
  page,
}) => {
  await typedSide(page);
  await useTool(page, "Box");
  await expect(status(page)).toHaveText(
    "Next: Box. Finish the typed value with Apply, or discard it.",
  );
  // Planted by the typing itself. Planted before it, any drawing of the form for another reason
  // made it fail too early: the field was gone, and the typing waited for it until the test ran
  // out of time (backlog 149).
  await page.evaluate(() => {
    document.addEventListener(
      "input",
      () => {
        sessionStorage.setItem("arcazar.plant", "web.plot.form");
      },
      { capture: true, once: true },
    );
  });
  await page.locator('[data-panel="site"]').getByLabel("Side 1 length").fill("12");
  await expect(toolButton(page, "Box")).toHaveAttribute("aria-pressed", "true");
  await expect(status(page)).toHaveText(
    "Box: type a width and depth, then click the plan to place.",
  );
  await page.evaluate(() => {
    sessionStorage.removeItem("arcazar.plant");
  });
  await inStep(page);
});

test("V9: the plan failing while it holds corners leaves no record; the queue moves on", async ({
  page,
}) => {
  // Free shape, three corners (2, 2), (12, 2), (12, 9), Box asked for; the plant then makes the
  // plan throw at its next drawing, which a fourth corner (2, 9) brings about.
  await openPlan(page);
  await useTool(page, "Free shape");
  for (const p of [
    [2, 2],
    [12, 2],
    [12, 9],
  ] as [number, number][])
    await clickAt(page, p);
  await useTool(page, "Box");
  await expect(status(page)).toHaveText("Next: Box. Finish the corners with Enter, or discard it.");
  const fourth = await screenOf(page, [2, 9]);
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "web.canvas.plan");
  });
  await page.mouse.click(fourth.x, fourth.y);
  await expect(page.locator('[data-fault="web.canvas.failed"]')).toBeVisible();
  await expect(toolButton(page, "Box")).toHaveAttribute("aria-pressed", "true");
  await expect(status(page)).toHaveText(
    "Box: type a width and depth, then click the plan to place.",
  );
  // The rest of the screen goes on: the Site tab's tools still open their panel.
  await page.evaluate(() => {
    sessionStorage.removeItem("arcazar.plant");
  });
  await useSiteTool(page, "Sides and angles");
  await inStep(page);
});
