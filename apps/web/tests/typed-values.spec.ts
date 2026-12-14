/**
 * B0.5 review, finding 4 and the tool-options finding: a length or an area typed in a field is
 * read by the core (`readQuantity`), as the field shows it: `1,234.56 m²` is 1234.56 m², `1,500`
 * is fifteen hundred, `12500 mm` is 12.5 m. Pressing Enter without a change sends nothing. The
 * tool options show their values through the shared formatter and refuse what is not a number.
 *
 * Expected values are worked out beside each step.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  ask,
  clickAt,
  commandCount,
  label,
  openPlan,
  showProperties,
  property,
  selected,
  useTool,
} from "./canvas.js";

async function typeInto(page: Page, field: ReturnType<Page["locator"]>, value: string) {
  await field.fill(value);
  await field.press("Enter");
}

function option(page: Page, name: string) {
  return page.locator("[data-tool-options]").getByLabel(name, { exact: true });
}

test("a typed length or area is read as the field shows it, and Enter alone sends nothing", async ({
  page,
}) => {
  await openPlan(page);
  await showProperties(page);
  await useTool(page, "Box");
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  await expect(property(page, "Width")).toHaveValue("10.000 m");
  const before = await commandCount(page);
  // Enter on the value as shown: nothing is sent.
  await property(page, "Width").press("Enter");
  // "12500 mm" is 12.5 m, never 12,500 m. 12.5 × 10 = 125 m².
  await typeInto(page, property(page, "Width"), "12500 mm");
  await expect(property(page, "Width")).toHaveValue("12.500 m");
  await expect(label(page, box)).toHaveText("125.00 m²");
  // Exactly one command since `before`: the Enter alone sent none.
  expect(await commandCount(page)).toBe(before + 1);
  // "1,500" is fifteen hundred metres, not 1. 12.5 × 1500 = 18,750 m².
  await typeInto(page, property(page, "Depth"), "1,500");
  await expect(property(page, "Depth")).toHaveValue("1,500.000 m");
  await expect(label(page, box)).toHaveText("18,750.00 m²");
  // Commas out of place are refused in words; nothing changes.
  await typeInto(page, property(page, "Depth"), "1,5");
  await expect(page.locator("[data-status-message]")).toContainText(/comma/i);
  expect(await commandCount(page)).toBe(before + 2);
  await expect(label(page, box)).toHaveText("18,750.00 m²");
});

test("a bubble's area typed as shown is read whole", async ({ page }) => {
  await openPlan(page);
  await showProperties(page);
  await useTool(page, "Bubble");
  await clickAt(page, [15, 20]);
  const bubble = await selected(page);
  await expect(property(page, "Area")).toHaveValue("50.00 m²");
  await typeInto(page, property(page, "Area"), "1,234.56 m²");
  // The field shows the typed text at once, so the core's value is waited for, not the field.
  // Stored as typed: 1234.56 m², within 0.000001 m² (old reading: 1).
  await expect
    .poll(async () => {
      const answer = await ask<{ values: Record<string, number> }>(page, "object", { id: bubble });
      return Math.abs((answer.values.area ?? 0) - 1234.56) < 1e-6;
    })
    .toBe(true);
  await expect(label(page, bubble)).toHaveText("1,234.56 m²");
});

test("tool options show formatted values, read typed ones in the core, refuse non-numbers", async ({
  page,
}) => {
  await openPlan(page);
  await useTool(page, "Box");
  await expect(option(page, "Width")).toHaveValue("10.000 m");
  await expect(option(page, "Floor height")).toHaveValue("3.000 m");
  await typeInto(page, option(page, "Width"), "Infinity");
  // The core's units reader refuses it in its own words, after the field's name (B0.18 T8, D-130).
  await expect(page.locator("[data-status-message]")).toContainText(/is not a length I can read/i);
  await typeInto(page, option(page, "Width"), "12500 mm");
  await expect(option(page, "Width")).toHaveValue("12.500 m");
  await typeInto(page, option(page, "Depth"), "8");
  await expect(option(page, "Depth")).toHaveValue("8.000 m");
  // The box placed with them: 12.5 × 8 = 100 m².
  await clickAt(page, [15, 20]);
  const box = await selected(page);
  await expect(label(page, box)).toHaveText("100.00 m²");
  await useTool(page, "Bubble");
  await expect(option(page, "Area")).toHaveValue("50.00 m²");
  await typeInto(page, option(page, "Area"), "1,200 m²");
  await expect(option(page, "Area")).toHaveValue("1,200.00 m²");
});
