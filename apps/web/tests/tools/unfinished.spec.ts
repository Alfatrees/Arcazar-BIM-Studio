/**
 * B0.19 (D-152): unfinished work is never dropped without the person's yes. Another tool asked
 * for waits in a queue shown in the status bar; Escape asks once and discards on the second
 * press, and so does the Discard button; a refused command keeps the work; a measure is a
 * reading, ended without asking; values typed in a site form wait for Apply. V9, a planted
 * fault, is in `screens/unfinished-fault.spec.ts`, apart from the try-out paths (D-131). V5 (a change from
 * elsewhere keeps a room's first corner) is the F15 test of `rooms-by-hand.spec.ts`, changed by
 * D-152 item 5. Every corner here is on the prepared plot of `openPlan` (30 × 40 m).
 */
import { expect, test, type Page } from "@playwright/test";
import { clickAt, commandCount, openPlan, useTool } from "../canvas.js";
import { inStep } from "../session.js";
import { openSite, typePin, useSiteTool } from "../site.js";
import { SCREENS } from "../workspace.js";

const status = (page: Page) => page.locator("[data-status-message]");
const drawing = (page: Page) => page.locator("[data-plan] .plan-drawing");
const toolButton = (page: Page, name: string) =>
  page.locator('[data-bar="tools"]').getByRole("button", { name, exact: true });

/** How many corners the outline being drawn has on screen: its points, less the one under the
 * pointer while it hovers the plan. */
async function cornersDrawn(page: Page): Promise<number> {
  const points = (await drawing(page).getAttribute("points")) ?? "";
  return points.trim() === "" ? 0 : points.trim().split(" ").length;
}

/** The Free shape tool with three corners placed, (2, 2), (12, 2) and (12, 9); the pointer is
 * then moved off the plan so the drawn outline shows only the corners. */
async function threeCorners(page: Page): Promise<void> {
  await openPlan(page);
  await useTool(page, "Free shape");
  for (const p of [
    [2, 2],
    [12, 2],
    [12, 9],
  ] as [number, number][])
    await clickAt(page, p);
  await page.mouse.move(1, 1);
  await expect.poll(() => cornersDrawn(page)).toBeGreaterThanOrEqual(3);
}

test("V1: a tool asked for with three corners placed waits, and is armed after Enter", async ({
  page,
}) => {
  await threeCorners(page);
  const before = await commandCount(page);
  await useTool(page, "Box");
  await expect(status(page)).toHaveText("Next: Box. Finish the corners with Enter, or discard it.");
  await expect(toolButton(page, "Free shape")).toHaveAttribute("aria-pressed", "true");
  await expect(toolButton(page, "Box")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => cornersDrawn(page)).toBeGreaterThanOrEqual(3);
  await page.screenshot({ path: `${SCREENS}/b0-19-v1-queue.png` });

  await page.locator("[data-plan]").focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => commandCount(page)).toBe(before + 1);
  await expect(toolButton(page, "Box")).toHaveAttribute("aria-pressed", "true");
  await expect(status(page)).toHaveText(
    "Box: type a width and depth, then click the plan to place.",
  );
  await inStep(page);
});

test("V2: clearing the queue keeps the tool and its three corners", async ({ page }) => {
  await threeCorners(page);
  await useTool(page, "Box");
  await page.getByRole("button", { name: "Clear the queue" }).click();
  await expect(page.getByRole("button", { name: "Clear the queue" })).toHaveCount(0);
  await expect(toolButton(page, "Free shape")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => cornersDrawn(page)).toBeGreaterThanOrEqual(3);
  await inStep(page);
});

test("V3: Escape once asks and keeps the corners; twice discards them; Discard does the same", async ({
  page,
}) => {
  await threeCorners(page);
  await useTool(page, "Box");
  await page.locator("[data-plan]").focus();
  await page.keyboard.press("Escape");
  await expect(status(page)).toHaveText("Press Escape again to discard 3 corners.");
  await expect.poll(() => cornersDrawn(page)).toBeGreaterThanOrEqual(3);
  await page.screenshot({ path: `${SCREENS}/b0-19-v3-escape-once.png` });
  await page.keyboard.press("Escape");
  await expect(drawing(page)).toHaveCount(0);
  await expect(toolButton(page, "Box")).toHaveAttribute("aria-pressed", "true");

  // By pointer: three corners again, then Discard pressed twice; nothing queued, so the Free
  // shape tool stays armed to continue.
  await useTool(page, "Free shape");
  for (const p of [
    [2, 2],
    [12, 2],
    [12, 9],
  ] as [number, number][])
    await clickAt(page, p);
  await page.mouse.move(1, 1);
  const discard = page.getByRole("button", { name: "Discard the unfinished work" });
  await discard.click();
  await expect(status(page)).toHaveText("Press Escape again to discard 3 corners.");
  await expect.poll(() => cornersDrawn(page)).toBeGreaterThanOrEqual(3);
  await discard.click();
  await expect(drawing(page)).toHaveCount(0);
  await expect(discard).toHaveCount(0);
  await expect(status(page)).toHaveText("Discarded 3 corners.");
  await expect(toolButton(page, "Free shape")).toHaveAttribute("aria-pressed", "true");
  await inStep(page);
});

test("V4: an outline the core refuses keeps its corners and shows the reason", async ({ page }) => {
  // Three corners on one line, (2, 2), (7, 2) and (12, 2): a shape of no area, which the core
  // refuses (its own check, B0.3).
  await openPlan(page);
  await useTool(page, "Free shape");
  for (const p of [
    [2, 2],
    [7, 2],
    [12, 2],
  ] as [number, number][])
    await clickAt(page, p);
  await page.mouse.move(1, 1);
  const before = await commandCount(page);
  await page.locator("[data-plan]").focus();
  await page.keyboard.press("Enter");
  // The core's reason: the closing edge, (12, 2) back to (2, 2), lies along the first edge,
  // (2, 2) to (7, 2), so edges 0 and 2 touch.
  await expect(status(page)).toContainText("edges 0 and 2 cross or touch");
  expect(await commandCount(page)).toBe(before);
  await expect.poll(() => cornersDrawn(page)).toBeGreaterThanOrEqual(3);
  await page.screenshot({ path: `${SCREENS}/b0-19-v4-refused.png` });
  await inStep(page);
});

test("V6: a measure ends without asking, and its reading stays in the status bar", async ({
  page,
}) => {
  // (2, 2) to (12, 2): 10 m.
  await openPlan(page);
  await useTool(page, "Measure");
  await clickAt(page, [2, 2]);
  await clickAt(page, [12, 2]);
  await expect(page.locator("[data-plan] [data-measure]")).toHaveText("10.000 m");
  await useTool(page, "Box");
  await expect(toolButton(page, "Box")).toHaveAttribute("aria-pressed", "true");
  await expect(status(page)).toContainText("Last measure: 10.000 m.");
  await inStep(page);
});

/** Opens the site with its pin set and Sides and angles armed, with side 1's length typed. */
async function typedSide(page: Page): Promise<void> {
  await openSite(page);
  await typePin(page, "26.8467", "80.9462");
  await useSiteTool(page, "Sides and angles");
  await page.locator('[data-panel="site"]').getByLabel("Side 1 length").fill("10");
}

test("V7: values typed and not applied keep the form; Box waits until Apply", async ({ page }) => {
  // A rectangle of 10 × 20 m by its sides and interior angles of 90°.
  await typedSide(page);
  const panel = page.locator('[data-panel="site"]');
  await useTool(page, "Box");
  await expect(status(page)).toHaveText(
    "Next: Box. Finish the typed value with Apply, or discard it.",
  );
  await expect(panel.getByLabel("Side 1 length")).toHaveValue("10");
  const values = [
    ["10", "90"],
    ["20", "90"],
    ["10", "90"],
    ["20", "90"],
  ];
  for (const [i, [length, angle]] of values.entries()) {
    await panel.getByLabel(`Side ${String(i + 1)} length`).fill(length ?? "");
    await panel.getByLabel(`Side ${String(i + 1)} interior angle`).fill(angle ?? "");
  }
  await panel.getByLabel("Bearing of the first side").fill("90");
  await expect(status(page)).toHaveText(
    "Next: Box. Finish the typed values with Apply, or discard it.",
  );
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(toolButton(page, "Box")).toHaveAttribute("aria-pressed", "true");
  await inStep(page);
});
