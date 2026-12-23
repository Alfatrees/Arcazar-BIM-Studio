/**
 * B0.23 check V12 (R12): on a touch screen nothing that is pressed is smaller than 44 px, and
 * every working control can be reached with the keyboard. Each set of screens in turn, on the
 * prepared plot F2 (30 by 40 m).
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openPrepared, showProperties } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { inStep, newPerson, signIn, signInPage } from "../session.js";
import { useSiteTool } from "../site.js";
import { SCREENS } from "../workspace.js";

const TOUCH = 44;
const ai = (page: Page) => page.locator('[data-panel="ai"]');

interface Target {
  name: string;
  width: number;
  height: number;
  /** Whether Tab, or an arrow key inside its group, brings the focus to it. */
  keyboard: boolean;
}

/** Every working control on the screen, as large as a press can hit it. */
const targets = (page: Page) =>
  page.evaluate(() => {
    const all = document.querySelectorAll<HTMLElement>(
      'button, a[href], input, select, textarea, summary, [role="treeitem"], [role="separator"]',
    );
    const found: Target[] = [];
    for (const e of all) {
      const box = e.closest("label") ?? e;
      if (!e.checkVisibility() || e.getAttribute("aria-disabled") === "true") continue;
      if ((e as HTMLInputElement).readOnly) continue;
      // A link inside a sentence is as high as its line (WCAG 2.5.8 leaves it out).
      if (e.closest(".maplibregl-ctrl-attrib") !== null) continue;
      const r = box.getBoundingClientRect();
      // A press may reach past what is drawn, by a box around it.
      const reach = getComputedStyle(e, "::after");
      const wide = reach.content === "none" ? 0 : parseFloat(reach.width) || 0;
      const high = reach.content === "none" ? 0 : parseFloat(reach.height) || 0;
      const group = e.closest(
        '[role="radiogroup"], [role="tablist"], [role="menu"], [role="tree"], [role="group"]',
      );
      found.push({
        name: e.getAttribute("aria-label") ?? (box.innerText.trim() || e.className),
        width: Math.max(r.width, wide),
        height: Math.max(r.height, high),
        keyboard: e.tabIndex >= 0 || group?.querySelector('[tabindex="0"]') != null,
      });
    }
    return found;
  });

async function check(page: Page, set: string): Promise<void> {
  await page.screenshot({ path: `${SCREENS}/touch-${set}.png` });
  const all = await targets(page);
  expect(all.length).toBeGreaterThan(1);
  const small = all.filter((t) => t.width < TOUCH - 0.5 || t.height < TOUCH - 0.5);
  const words = (t: Target) => `${t.name}: ${t.width.toFixed(0)} x ${t.height.toFixed(0)}`;
  expect.soft([...new Set(small.map(words))], `${set}: smaller than a finger`).toEqual([]);
  const lost = all.filter((t) => !t.keyboard).map((t) => t.name);
  expect.soft([...new Set(lost)], `${set}: not reached by keyboard`).toEqual([]);
}

test.describe("V12: touch", () => {
  test.use({ hasTouch: true, viewport: { width: 1366, height: 1024 } });

  test("the pages before a project", async ({ page, request }) => {
    await page.goto("/");
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await check(page, "sign-in");
    await signInPage(page, await signIn(request, newPerson()));
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Create project" })).toBeVisible();
    await check(page, "projects");
    await page.getByRole("button", { name: "Bye-laws" }).click();
    await expect(page.getByLabel("Building use")).toBeVisible();
    await check(page, "bye-laws");
  });

  test("the workspace, the site tool, the rules, the programme and the agents", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openPrepared(page, "plot");
    await showProperties(page);
    await check(page, "workspace");
    for (const tool of ["Sides and angles", "Coordinates"]) {
      await useSiteTool(page, tool);
      await check(page, `site-${tool.toLowerCase().replaceAll(" ", "-")}`);
      await page.keyboard.press("Escape");
    }
    await attachSheet(page);
    await inStep(page);
    await check(page, "rules");
    await page.getByRole("tab", { name: "Concept", exact: true }).click();
    const schedule = '[data-control="concept.program.area-schedule"]';
    if ((await page.locator(`[data-bar="tools"] ${schedule}`).count()) === 0)
      await page.getByRole("button", { name: "All Program tools" }).click();
    await page.locator(schedule).first().click();
    const programme = page.locator('[data-panel="programme"]');
    await programme.getByLabel("Template").selectOption("house-3bed");
    await programme.getByRole("button", { name: "Use template" }).click();
    for (const tab of await programme.getByRole("tab").all()) {
      await tab.click();
      await check(page, `programme-${(await tab.innerText()).toLowerCase().replaceAll(" ", "-")}`);
    }
    for (const tab of ["Team", "Log", "Work"]) {
      await ai(page).getByRole("tab", { name: tab }).click();
      await check(page, `agents-${tab.toLowerCase()}`);
    }
  });
});

/** Presses Tab until the focus is on `target`; a person goes no other way. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    if (await target.evaluate((e) => e === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Not reached by Tab.");
}

test("V12: keyboard: a tool, a road width, the agents' work and its Keep, without a pointer", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openPrepared(page, "plot");
  await attachSheet(page);
  const rules = page.locator('[data-panel="rules"]');

  // The road width, typed.
  const road = rules.getByLabel("Edge 1: road width");
  await tabTo(page, road);
  await page.keyboard.press("Control+a");
  await page.keyboard.type("15");
  await page.keyboard.press("Enter");
  await expect(road).toHaveValue(/15/);
  // The edge's role: one stop, then the arrows.
  const roles = rules.locator('[data-edge="1"]').getByRole("radio");
  await tabTo(page, roles.nth(1));
  await page.keyboard.press("ArrowRight");
  await expect(roles.nth(2)).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await expect(roles.nth(1)).toBeChecked();
  await inStep(page);

  // The agents: ask, wait, keep.
  await tabTo(page, ai(page).getByRole("button", { name: "Massing options" }));
  await page.keyboard.press("Enter");
  await tabTo(page, ai(page).getByRole("button", { name: "Make the options" }));
  await page.keyboard.press("Enter");
  const run = ai(page).locator("[data-run]");
  await expect(run).toHaveAttribute("data-state", "waiting", { timeout: 60_000 });
  await tabTo(
    page,
    ai(page)
      .getByRole("button", { name: /^Keep / })
      .first(),
  );
  await page.keyboard.press("Enter");
  const sure = ai(page).getByRole("button", { name: "Keep it all the same" });
  const kept = ai(page).getByRole("list", { name: "Earlier work" }).getByText(/Kept/);
  await expect(sure.or(kept)).toBeVisible();
  if (await sure.isVisible()) {
    await tabTo(page, sure);
    await page.keyboard.press("Enter");
  }
  await expect(kept).toBeVisible({ timeout: 30_000 });
});
