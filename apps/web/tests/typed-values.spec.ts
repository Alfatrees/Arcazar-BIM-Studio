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
  blockOnScreen,
  clickAt,
  commandCount,
  label,
  openPlan,
  showProperties,
  property,
  selected,
  useTool,
} from "./canvas.js";
import { linkReady, signIn, signInPage } from "./session.js";
import { keepInside } from "./site.js";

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

/** The block's floor-to-floor height in metres, read from the core. */
async function floorHeight(page: Page, id: string): Promise<number | undefined> {
  const o = await ask<{ parameters: { floor_height?: number } }>(page, "object", { id });
  return o.parameters.floor_height;
}

/** V5's words: the limits and the value in words, and no code word, field name or brace. */
async function expectPlainRefusal(page: Page, limit: string, value: string): Promise<void> {
  const status = page.locator("[data-status-message]");
  await expect(status).toContainText("more than 0");
  await expect(status).toContainText(`at most ${limit}`);
  await expect(status).toContainText(value);
  const text = await status.innerText();
  for (const word of ["floor_height", "invalid", "must be from", "{", "}", "_"])
    expect(text, `"${word}" in "${text}"`).not.toContain(word);
}

test("V5: an impossible floor-to-floor height is refused in plain words, in metres", async ({
  page,
}) => {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 3);
  // The box tool's floor height, 3 m, is kept through the refusal.
  expect(await floorHeight(page, block)).toBe(3);
  await typeInto(page, property(page, "Floor-to-floor height"), "120 m");
  // The guard is 100 m (R5, backlog 48); 120 m is above it.
  await expectPlainRefusal(page, "100 m", "120 m");
  expect(await floorHeight(page, block)).toBe(3);
});

test("V5: an impossible floor-to-floor height is refused in feet and inches in a feet project", async ({
  page,
}) => {
  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const who = await signIn(page.request);
  await signInPage(page, who);
  await page.goto("/");
  await page.getByLabel("New project name").fill("Guard in feet");
  await page.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.locator("[data-plan][data-ready]").waitFor();
  await linkReady(page);
  const block = await blockOnScreen(page, [15, 20], 3);
  const before = await floorHeight(page, block);
  await typeInto(page, property(page, "Floor-to-floor height"), "394 ft");
  // 100 m / 0.3048 = 328.084 ft = 328 ft 1.0079 in; to 1/8 in: 328′-1″ (D-127 item 2, Q1: the
  // check is "at most 328′"). 394 ft = 120.0912 m, shown back as 394′-0″.
  await expectPlainRefusal(page, "328′", "394′-0″");
  expect(await floorHeight(page, block)).toBe(before);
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

test("B5 (T22): a value typed and left by a click away is kept as Enter keeps it; Escape cancels", async ({
  page,
}) => {
  // Script B step 5 and script D step 2: "Click away after each so it is kept". The click away
  // is on the panel's level line, which takes no input.
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 2);
  const name = property(page, "Name");
  const away = page.locator('[data-panel="properties"] [data-questions] [data-level-reached]');
  const stored = async () =>
    (await ask<{ parameters: { name?: string } }>(page, "object", { id: block })).parameters.name;
  const before = await commandCount(page);

  // Typed and left: one command, the same as Enter sends.
  await name.fill("House A");
  await away.click();
  await expect(name).not.toBeFocused();
  await expect.poll(stored).toBe("House A");
  await expect(name).toHaveValue("House A");
  await expect.poll(() => commandCount(page)).toBe(before + 1);

  // Left with the text as shown: nothing is sent.
  await name.click();
  await away.click();
  // Escape cancels: the value shown comes back, and leaving afterwards sends nothing.
  await name.fill("House B");
  await name.press("Escape");
  await expect(name).toHaveValue("House A");
  await away.click();
  // Enter, then a click away: sent once only.
  await name.fill("House C");
  await name.press("Enter");
  await away.click();
  await expect.poll(stored).toBe("House C");
  // One command for House A and one for House C; none for the unchanged, cancelled or second
  // leaving of the field.
  await expect.poll(() => commandCount(page)).toBe(before + 2);
  // Once the app has settled, still exactly two: nothing late from the leavings.
  await page.waitForTimeout(1_000);
  expect(await commandCount(page)).toBe(before + 2);
  expect(await stored()).toBe("House C");
});

test("T22: leaving the window or tab keeps a half-typed value unsent; back, a click away sends it", async ({
  page,
}) => {
  await openPlan(page, false);
  const block = await blockOnScreen(page, [15, 20], 2);
  const name = property(page, "Name");
  const away = page.locator('[data-panel="properties"] [data-questions] [data-level-reached]');
  const stored = async () =>
    (await ask<{ parameters: { name?: string } }>(page, "object", { id: block })).parameters.name;
  const was = await stored();
  const before = await commandCount(page);
  await name.fill("House A");
  // The window loses focus (another window or tab is chosen): the page no longer has focus when
  // the field's blur arrives.
  await name.evaluate((el: HTMLInputElement) => {
    Object.defineProperty(document, "hasFocus", { value: () => false, configurable: true });
    el.blur();
  });
  await expect(name).toHaveValue("House A");
  await page.waitForTimeout(1_000);
  expect(await commandCount(page)).toBe(before);
  expect(await stored()).toBe(was);
  // Back in the window, at the field, then a click away: sent once.
  await name.evaluate((el: HTMLInputElement) => {
    Reflect.deleteProperty(document, "hasFocus");
    el.focus();
  });
  await expect(name).toHaveValue("House A");
  await away.click();
  await expect.poll(stored).toBe("House A");
  await expect.poll(() => commandCount(page)).toBe(before + 1);
});

test("T22: a width typed for one box and left by choosing another goes to the first box only", async ({
  page,
}) => {
  // Review of the B5 repair: the Properties fields were keyed by label alone, so a change of
  // selection kept the same box with what was typed in it. A click on the plan leaves the field
  // first, so the text goes to the box it was typed for; the other box's field shows its own value.
  await openPlan(page);
  await showProperties(page);
  await useTool(page, "Box");
  // Two 10 m boxes inside the 30 by 40 m plot, apart: 3 to 13 by 5 to 15, and 17 to 27 by 25 to 35.
  await clickAt(page, [8, 10]);
  const a = await selected(page);
  await useTool(page, "Box");
  await clickAt(page, [22, 30]);
  const b = await selected(page, a);
  await useTool(page, "Select");
  await clickAt(page, [8, 10]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(a);
  const width = async (id: string) =>
    (await ask<{ parameters: { shape: { box: { width: number } } } }>(page, "object", { id }))
      .parameters.shape.box.width;
  const before = await commandCount(page);
  await property(page, "Width").fill("12 m");
  // B is chosen on the plan without Enter.
  await clickAt(page, [22, 30]);
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(b);
  // A is 12 m wide (typed), B stays 10 m (the Box tool's size), and the field shows B's width.
  await expect.poll(() => width(a)).toBe(12);
  await expect(property(page, "Width")).toHaveValue("10.000 m");
  await page.waitForTimeout(1_000);
  expect(await width(b)).toBe(10);
  expect(await commandCount(page)).toBe(before + 1);
});
