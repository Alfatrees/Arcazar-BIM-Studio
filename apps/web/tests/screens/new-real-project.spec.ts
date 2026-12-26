/**
 * B0.24 step 3, repairs after the fresh judge (log T19): the new screen on a project as an
 * architect has it, with a pin on the map, a plot and a bye-law. The prepared projects have no
 * pin, so what the map and the limits add to the page is checked here.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openPrepared } from "../canvas.js";
import { linkReady } from "../session.js";
import { SCREENS, toNewScreen } from "../workspace.js";

const foot = (page: Page) => page.locator(".foot");
const scale = (page: Page) => foot(page).locator("[data-plan-scale]");
const rail = (page: Page, name: string) =>
  page.locator(".rail").getByRole("button", { name: new RegExp(`^${name}`) });
const field = (page: Page) => page.locator(".chat").locator("textarea").first();

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
async function boxOf(l: Locator): Promise<Box> {
  const b = await l.boundingBox();
  expect(b).not.toBeNull();
  return b as Box;
}
const apart = (a: Box, b: Box) =>
  a.x + a.width <= b.x + 0.5 ||
  b.x + b.width <= a.x + 0.5 ||
  a.y + a.height <= b.y + 0.5 ||
  b.y + b.height <= a.y + 0.5;

/** The prepared model with a pin and the bye-law of Lucknow, on the new screen. */
async function openReal(page: Page) {
  await openPrepared(page, "programme");
  await toNewScreen(page);
  await linkReady(page);
  const panel = page.locator('[data-panel="left"]');
  await rail(page, "Site").click();
  await panel.getByRole("button", { name: "Set: Pin" }).click();
  await panel.getByLabel("Latitude").fill("26.8467");
  await panel.getByLabel("Longitude").fill("80.9462");
  await panel.getByRole("button", { name: "Set the pin" }).click();
  await expect(panel.locator('[data-site-line="pin"]')).toContainText("26.8467");
  await rail(page, "Rules").click();
  await panel.getByLabel("Building use").selectOption({ label: "Residential plotted single unit" });
  await panel.getByRole("button", { name: "Apply these bye-laws" }).click();
  await expect(panel.locator(".rules-sheet")).toContainText("Lucknow Development Authority");
  await rail(page, "Site").click();
  await panel.locator('[data-edge="0"]').getByRole("radio", { name: "Front" }).click();
  const road = panel.getByLabel("Side A: road width");
  await road.fill("12");
  await road.press("Enter");
  await rail(page, "Site").click();
  await expect(panel).toBeHidden();
  await expect(page.locator("[data-envelope]").first()).toBeAttached();
}

/** The lowest point of the plot on the page, as the plan draws it. */
const plotFoot = (page: Page) =>
  page.evaluate(() => {
    const outline = JSON.parse(
      document.querySelector("[data-site-plot]")?.getAttribute("data-outline") ?? "[]",
    ) as [number, number][];
    return Math.max(...outline.map(([x, y]) => window.arcazar?.plan?.toScreen(x, y).y ?? 0));
  });

test("a project with a pin opens fitted, and its front stands clear of the chat", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openReal(page);
  await linkReady(page);
  await page.reload();
  await expect(page.locator("[data-site-plot]")).toBeAttached();
  await expect(page.locator("[data-sheet]")).toBeAttached();
  await expect.poll(() => page.locator("[data-sheet-label]").count()).toBeGreaterThan(0);
  const opened = await scale(page).textContent();
  await foot(page).getByRole("button", { name: "Fit", exact: true }).click();
  await expect(scale(page)).toHaveText(opened ?? "");
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await foot(page).getByRole("button", { name: "Fit", exact: true }).click();
    const chat = await boxOf(page.locator(".chat"));
    await expect.poll(() => plotFoot(page)).toBeLessThan(chat.y);
    await page.screenshot({ path: `${SCREENS}/real-${String(width)}.png` });
    // Nothing in the foot stands over its neighbour.
    const parts = await foot(page)
      .locator(":scope > *")
      .evaluateAll((all) =>
        all.map((e) => {
          const r = document.createRange();
          r.selectNodeContents(e);
          const [a, b] = [r.getBoundingClientRect(), e.getBoundingClientRect()];
          return { from: b.left, to: Math.max(a.right, b.right), width: b.width };
        }),
      );
    const seen = parts.filter((p) => p.width > 0);
    for (const [i, p] of seen.entries()) {
      const next = seen[i + 1];
      if (next !== undefined)
        expect(p.to, `${String(width)}: ${String(i)}`).toBeLessThanOrEqual(next.from + 1);
    }
  }
});

test("the plot is drawn once, by the plan", async ({ page }) => {
  test.setTimeout(60_000);
  await openReal(page);
  await expect(page.locator("[data-shapes]")).not.toHaveAttribute("data-shapes", /plot/);
});

test("the key, the note of the bye-law and the map's buttons stand clear of one another", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openReal(page);
  const note = page.locator("[data-envelope-label]");
  const buttons = page.locator(".map-view .maplibregl-ctrl-group");
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    const others = [buttons, page.locator(".chat"), page.locator(".annotation-key")];
    const found: Box[] = [];
    if ((await note.count()) > 0) found.push(await boxOf(note));
    for (const l of others) if ((await l.count()) > 0) found.push(await boxOf(l));
    for (const [i, a] of found.entries())
      for (const b of found.slice(i + 1))
        expect(apart(a, b), `${String(width)}: ${JSON.stringify([a, b])}`).toBe(true);
    await page.screenshot({ path: `${SCREENS}/real-key-${String(width)}.png` });
  }
});

test("Escape leaves the tool, Select shows it, and choosing leaves the chat in place", async ({
  page,
}) => {
  await openPrepared(page, "programme");
  await toNewScreen(page);
  const row = page.locator(".tools-row");
  const select = row.getByRole("button", { name: "Select", exact: true });
  await expect(select).toHaveAttribute("aria-pressed", "true");
  await page.locator(".top-row").getByRole("tab", { name: "Concept", exact: true }).click();
  const box = row.getByRole("button", { name: "Box", exact: true });
  await box.click();
  await expect(box).toHaveAttribute("aria-pressed", "true");
  await expect(select).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await expect(box).toHaveAttribute("aria-pressed", "false");
  await expect(select).toHaveAttribute("aria-pressed", "true");
  await expect(field(page)).toBeVisible();
  // A thing chosen: its Parameters open, and the chat's field stays to be typed in.
  const plan = await boxOf(page.locator("[data-plan]"));
  await page.mouse.click(plan.x + plan.width / 2, plan.y + plan.height / 2);
  await expect(page.locator('[data-panel="parameters"]')).toBeVisible();
  await expect(field(page)).toBeVisible();
});

test("a tool's options stay whole between the panels", async ({ page }) => {
  await openPrepared(page, "programme");
  await toNewScreen(page);
  await page.locator(".top-row").getByRole("tab", { name: "Concept", exact: true }).click();
  await rail(page, "Rules").click();
  await page.locator(".tools-row").getByRole("button", { name: "Box", exact: true }).click();
  const plan = await boxOf(page.locator("[data-plan]"));
  await page.mouse.click(plan.x + plan.width * 0.6, plan.y + plan.height * 0.5);
  const parameters = page.locator('[data-panel="parameters"]');
  await expect(parameters).toBeVisible();
  const options = page.locator("[data-tool-options]");
  await expect
    .poll(async () => {
      const [o, p] = [await boxOf(options), await boxOf(parameters)];
      return p.x - (o.x + o.width);
    })
    .toBeGreaterThanOrEqual(0);
});

test("the units in the foot open the boxes that change them", async ({ page }) => {
  await openPrepared(page, "programme");
  await toNewScreen(page);
  await foot(page)
    .getByRole("button", { name: /^Units/ })
    .click();
  await expect(page.locator('[data-panel="left"]').getByLabel("Digit grouping")).toBeVisible();
});
