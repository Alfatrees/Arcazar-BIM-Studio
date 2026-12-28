/**
 * B0.23 check V12 (R12): on a touch screen nothing that is pressed is smaller than 44 px, and
 * every working control can be reached with the keyboard. Each set of screens in turn, on the
 * prepared plot F2 (30 by 40 m).
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openPrepared, showProperties, useTool } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { inStep, newPerson, signIn, signInPage, toEarlierScreen } from "../session.js";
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

test.describe("V12: touch, the rest of the screens", () => {
  test.use({ hasTouch: true, viewport: { width: 1366, height: 1024 } });

  test("a DXF plot, the layers, the 3D view, the reports, an agent of one's own, and the comparison", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openPrepared(page, "plot");
    await useSiteTool(page, "Import a DXF plot");
    await check(page, "site-dxf");
    await page.keyboard.press("Escape");
    await page.locator('[data-panel="left"]').getByRole("tab", { name: "Layers" }).click();
    await check(page, "layers");
    await attachSheet(page);
    await page.getByRole("button", { name: "Reports panel" }).click();
    await expect(page.locator('[data-panel="reports"]')).toBeVisible();
    await check(page, "reports");
    await ai(page).getByRole("tab", { name: "Team" }).click();
    await ai(page).getByRole("button", { name: "Add an agent" }).click();
    await expect(ai(page).locator(".ai-tool").first()).toBeVisible();
    await check(page, "agent-of-your-own");
    await ai(page).getByRole("tab", { name: "Work" }).click();
    await ai(page).getByRole("button", { name: "Massing options" }).click();
    await check(page, "massing-options");
    await ai(page).getByRole("button", { name: "Make the options" }).click();
    await expect(ai(page).locator("[data-run]")).toHaveAttribute("data-state", "waiting", {
      timeout: 120_000,
    });
    await check(page, "options");
    await ai(page).getByRole("button", { name: "Compare side by side" }).click();
    await expect(page.locator('[data-panel="compare"]')).toBeVisible();
    await check(page, "comparison");
    await page.getByRole("button", { name: "Two windows side by side" }).click();
    await expect(page.locator("[data-view3d][data-ready]")).toBeVisible();
    await check(page, "3d-view");
    // Orbit and Pan stand below the cube, and cover none of it.
    const cube = await page.getByRole("group", { name: "View cube" }).boundingBox();
    const modes = await page.locator(".view3d-modes").boundingBox();
    if (cube === null || modes === null) throw new Error("No cube, or no Orbit and Pan.");
    expect(modes.y).toBeGreaterThanOrEqual(cube.y + cube.height);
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

/** Opens a tool of the ribbon: Tab to the tabs, the arrows to the right one, then the tool, in
 * the bar or in its group's pop-up. */
async function toolByKeys(page: Page, tab: string, id: string, group: string): Promise<void> {
  const tabs = page.locator('[data-bar="tabs"]');
  await tabTo(page, tabs.locator('[role="tab"][tabindex="0"]'));
  const wanted = tabs.getByRole("tab", { name: tab, exact: true });
  for (let i = 0; i < 14 && !(await wanted.evaluate((e) => e === document.activeElement)); i += 1)
    await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  const tool = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await tool.count()) > 0) await tabTo(page, tool);
  else {
    await tabTo(page, page.getByRole("button", { name: `All ${group} tools` }));
    await page.keyboard.press("Enter");
    await tabTo(page, page.getByRole("dialog").locator(`[data-control="${id}"]`));
  }
  await page.keyboard.press("Enter");
}

test("V12: keyboard: sign-in, a project, a plot by sides and angles, the programme and the team", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.goto("/");
  await tabTo(page, page.getByLabel("Test person"));
  await page.keyboard.type(newPerson("keys"));
  await tabTo(page, page.getByRole("button", { name: "Sign in" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
  await toEarlierScreen(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
  await tabTo(page, page.getByLabel("New project name"));
  await page.keyboard.type("By keyboard");
  await tabTo(page, page.getByRole("button", { name: "Create project" }));
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-shell-ready]")).toBeVisible({ timeout: 20_000 });

  await toolByKeys(page, "Site", "site.plot.sides-and-angles", "Plot");
  const form = page.locator('[data-panel="site"]');
  await expect(form).toBeVisible();
  await tabTo(page, form.getByLabel("Bearing of the first side"));
  await page.keyboard.type("90");
  for (const [i, length] of ["30", "40", "30", "40"].entries()) {
    await tabTo(page, form.getByLabel(`Side ${String(i + 1)} length`));
    await page.keyboard.type(length);
    await tabTo(page, form.getByLabel(`Side ${String(i + 1)} interior angle`));
    await page.keyboard.type("90");
  }
  await tabTo(page, form.getByRole("button", { name: "Apply", exact: true }));
  await page.keyboard.press("Enter");
  await expect(page.locator(".site-chip")).toContainText("1,200.00 m²");
  await inStep(page);

  await toolByKeys(page, "Concept", "concept.program.area-schedule", "Program");
  const programme = page.locator('[data-panel="programme"]');
  await tabTo(page, programme.getByLabel("Template"));
  // The list's choice by its first letters, as a person does.
  await page.keyboard.type("House, 3");
  await tabTo(page, programme.getByRole("button", { name: "Use template" }));
  await page.keyboard.press("Enter");
  await expect(programme.locator('[data-total="carpet"]')).toBeVisible();
  await tabTo(page, programme.locator('[role="tab"][tabindex="0"]'));
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(programme.getByRole("tab", { name: "Room list" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await tabTo(page, ai(page).locator('[role="tab"][tabindex="0"]'));
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await tabTo(page, ai(page).getByRole("button", { name: "Add an agent" }));
  await page.keyboard.press("Enter");
  await expect(ai(page).locator(".ai-tool").first()).toBeVisible();
});

test("V12: keyboard: the options compared, one kept from there, and a report made", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openPrepared(page, "plot");
  await attachSheet(page);
  await tabTo(page, ai(page).getByRole("button", { name: "Massing options" }));
  await page.keyboard.press("Enter");
  await tabTo(page, ai(page).getByRole("button", { name: "Make the options" }));
  await page.keyboard.press("Enter");
  await expect(ai(page).locator("[data-run]")).toHaveAttribute("data-state", "waiting", {
    timeout: 120_000,
  });
  await tabTo(page, ai(page).getByRole("button", { name: "Compare side by side" }));
  await page.keyboard.press("Enter");
  const compare = page.locator('[data-panel="compare"]');
  await expect(compare).toBeVisible();
  await tabTo(page, compare.getByRole("button", { name: /^Keep / }).last());
  await page.keyboard.press("Enter");
  const sure = ai(page).getByRole("button", { name: "Keep it all the same" });
  const kept = ai(page).getByRole("list", { name: "Earlier work" }).getByText(/Kept/);
  await expect(sure.or(kept)).toBeVisible({ timeout: 30_000 });
  if (await sure.isVisible()) {
    await tabTo(page, sure);
    await page.keyboard.press("Enter");
  }
  await expect(kept).toBeVisible({ timeout: 30_000 });
  await inStep(page);

  await toolByKeys(page, "Analyze", "analyze.analyze.report", "Analyze");
  const reports = page.locator('[data-panel="reports"]');
  await tabTo(page, reports.getByRole("button", { name: "Make report" }));
  await page.keyboard.press("Enter");
  await expect(reports.getByText("Ready")).toBeVisible({ timeout: 90_000 });
});

test("B0.17, E5: nothing covers the options of the Box tool, with panels at both sides", async ({
  page,
}) => {
  // The rehearsal of the exit test: the note of the pin and the plot lay over "Floor height".
  await openPrepared(page, "plot");
  await showProperties(page);
  await page.getByRole("button", { name: "Rules panel" }).click();
  await expect(page.locator('[data-panel="rules"]')).toBeVisible();
  await expect(page.locator(".site-chip")).toBeVisible();
  await useTool(page, "Box");
  const options = page.locator("[data-plan] .plan-options");
  await expect(options).toBeVisible();
  const covered = await options.locator("input, select, label").evaluateAll((fields) =>
    fields
      .filter((f) => {
        const b = f.getBoundingClientRect();
        // The rightmost part of each is what the note lay over.
        const top = document
          .elementsFromPoint(b.right - 3, b.top + b.height / 2)
          .find((e) => getComputedStyle(e).visibility !== "hidden");
        return top?.closest(".plan-options") == null;
      })
      .map((f) => f.getAttribute("aria-label") ?? f.textContent),
  );
  expect(covered).toEqual([]);
  // The note has no pointer events, so it is asked for itself.
  await expect(page.locator(".site-chip")).toBeHidden();
  await useTool(page, "Select");
  await expect(page.locator(".site-chip")).toBeVisible();
});

test("B0.17: with no floor to stand on, the Rooms tool says what to do", async ({ page }) => {
  await openPrepared(page, "plot");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  await page
    .locator('[data-bar="tools"]')
    .getByRole("button", { name: "Rooms and areas", exact: true })
    .click();
  await expect(page.locator("[data-plan] [data-tool-options]")).toContainText(
    "use Promote to, Element",
  );
});
