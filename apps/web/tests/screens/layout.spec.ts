/**
 * B0.5 check V21: the workspace matches the approved layout (R22, D-040).
 * Bar heights 40, 32, 64 and 28 px at 1440 by 900; the docks; every panel minimises, closes,
 * reopens from its button and resizes by its corner; every group's pop-up lists every tool.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { controls, laterOf, RIBBON_TABS } from "../../src/shell/commands.js";
import {
  createProject,
  inStep,
  linkReady,
  newPerson,
  signIn,
  signInByScreen,
  signInPage,
} from "../session.js";
import { bothWindows, heightOf, openWorkspace, SCREENS, showPlanned } from "../workspace.js";

test.describe("B0.5 V21: the approved layout", () => {
  test.beforeEach(async ({ page }) => {
    await openWorkspace(page);
  });

  test("the four bars have the approved heights", async ({ page }) => {
    // Heights from the approved screen (docs/design/workspace-reference/Main.dc.html, D-040).
    expect(await heightOf(page, '[data-bar="top"]')).toBe(40);
    expect(await heightOf(page, '[data-bar="tabs"]')).toBe(32);
    expect(await heightOf(page, '[data-bar="tools"]')).toBe(64);
    expect(await heightOf(page, '[data-bar="status"]')).toBe(28);
    await page.screenshot({ path: `${SCREENS}/layout-dark.png` });
  });

  test("the docks hold their panels at the approved places", async ({ page }) => {
    // Left dock: 8 px in, 8 px under the ribbon (top 136 + 8), 280 px wide (D-176 item 2). Right dock: 320 px wide.
    const left = await page.locator('[data-panel="left"]').boundingBox();
    expect(left).toMatchObject({ x: 8, y: 144, width: 280 });
    // B0.18 (D-121 item 4, D-125 item 3): Figures opens from its button, at its place; the
    // Properties panel is the left dock's third tab, inside it.
    await page.getByRole("button", { name: "Figures panel" }).click();
    const figures = await page.locator('[data-panel="figures"]').boundingBox();
    expect(figures?.x).toBe(8);
    expect(figures?.width).toBe(280);
    // Figures sits 8 px above the 28 px status bar: its bottom edge is at 900 - 28 - 8 = 864.
    expect((figures?.y ?? 0) + (figures?.height ?? 0)).toBe(864);
    await page.getByRole("tab", { name: "Properties", exact: true }).click();
    const props = await page.locator('[data-panel="properties"]').boundingBox();
    expect(props?.x ?? 0).toBeGreaterThanOrEqual(8);
    expect((props?.x ?? 0) + (props?.width ?? 0)).toBeLessThanOrEqual(8 + 280);
    expect(props?.y ?? 0).toBeGreaterThanOrEqual(144);
    const ai = await page.locator('[data-panel="ai"]').boundingBox();
    expect(ai?.width).toBe(320);
    expect((ai?.x ?? 0) + (ai?.width ?? 0)).toBe(1432);
    expect((ai?.y ?? 0) + (ai?.height ?? 0)).toBe(864);
    await expect(page.locator('[data-panel="left"]')).toContainText("Browser");
    await expect(page.locator('[data-panel="left"]')).toContainText("Layers");
    await expect(page.locator('[data-panel="left"]')).toContainText("Properties");
  });

  test("B0.18 T22: the left dock's tabs, minimise and close fit its heading in a wide font", async ({
    page,
  }) => {
    // Geist Sans is not shipped, so each computer falls back to its own font. GitHub's Linux
    // machines use a wider one than Windows, and there the three tabs pushed the close button
    // past the dock's right edge, where it was cut off (found by pull request 123's F2 test).
    // Verdana (Windows) and DejaVu Sans (Linux) are wide fonts present on each machine.
    await page.addStyleTag({
      content: '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }',
    });
    const left = page.locator('section[data-panel="left"]');
    const controls = [
      ...(await left.getByRole("tablist", { name: "Left panel" }).getByRole("tab").all()),
      left.getByRole("button", { name: /^Minimise / }),
      left.getByRole("button", { name: /^Close / }),
    ];
    expect(controls.length).toBe(3 + 2);
    const dock = await left.boundingBox();
    if (dock === null) throw new Error("the left dock is not on screen");
    for (const c of controls) {
      const b = await c.boundingBox();
      if (b === null) throw new Error("a heading control is not on screen");
      const name = (await c.getAttribute("aria-label")) ?? (await c.textContent()) ?? "";
      // Wholly inside the dock's 280 px box, to 0.5 px: nothing cut off at its edge.
      expect.soft(b.x, `${name}: left edge`).toBeGreaterThanOrEqual(dock.x - 0.5);
      expect
        .soft(b.x + b.width, `${name}: right edge`)
        .toBeLessThanOrEqual(dock.x + dock.width + 0.5);
      // And the click lands on it.
      await c.click({ trial: true, timeout: 2000 });
    }
    await page.screenshot({ path: `${SCREENS}/T22-left-dock-heading-wide-font.png` });
  });

  test("every panel has a solid heading over a glass body", async ({ page }) => {
    // B0.18: Figures is opened from its button; Properties is shown in the left dock, whose
    // heading and body it then has.
    await page.getByRole("button", { name: "Figures panel" }).click();
    await page.getByRole("tab", { name: "Properties", exact: true }).click();
    for (const id of ["left", "figures", "properties", "ai"]) {
      const panel = page
        .locator("section[data-panel]")
        .filter({ has: page.locator(`[data-panel="${id}"]`) })
        .or(page.locator(`section[data-panel="${id}"]`));
      const head = panel.locator("[data-panel-head]");
      const headBg = await head.evaluate((e) => getComputedStyle(e).backgroundColor);
      expect(headBg, `${id} heading`).toBe("rgb(0, 0, 0)");
      const bodyBg = await panel.evaluate((e) => getComputedStyle(e).backgroundColor);
      expect(bodyBg, `${id} body`).toBe("rgba(30, 30, 30, 0.5)");
      const blur = await panel.evaluate((e) => getComputedStyle(e).backdropFilter);
      expect(blur, `${id} blur`).toBe("blur(8px)");
    }
  });

  // B0.18 (D-121 item 4, D-125 item 3): Figures starts closed, and Properties is the left
  // dock's third tab, shown when its button is pressed; each is opened by its button first.
  const PANELS: { id: string; button: string; name: string; startsClosed?: true }[] = [
    { id: "left", button: "Project browser", name: "Project browser" },
    { id: "figures", button: "Figures", name: "Figures", startsClosed: true },
    { id: "left", button: "Properties", name: "Properties", startsClosed: true },
    { id: "ai", button: "Arcazar AI", name: "Arcazar AI" },
  ];

  for (const p of PANELS) {
    test(`the ${p.name} panel minimises, closes, reopens and resizes`, async ({ page }) => {
      const panel = page.locator(`[data-panel="${p.id}"]`);
      const button = page.getByRole("button", { name: `${p.button} panel` });
      if (p.startsClosed) {
        await expect(button).toHaveAttribute("aria-pressed", "false");
        await button.click();
      }
      await expect(button).toHaveAttribute("aria-pressed", "true");

      await panel.getByRole("button", { name: `Minimise ${p.name}` }).click();
      await expect(panel.locator("[data-panel-body]")).toBeHidden();
      await panel.getByRole("button", { name: `Expand ${p.name}` }).click();
      await expect(panel.locator("[data-panel-body]")).toBeVisible();

      await panel.getByRole("button", { name: `Close ${p.name}` }).click();
      await expect(panel).toHaveCount(0);
      await expect(button).toHaveAttribute("aria-pressed", "false");
      await button.click();
      await expect(panel).toBeVisible();
      await expect(button).toHaveAttribute("aria-pressed", "true");

      const grip = panel.getByRole("button", { name: `Resize ${p.name}` });
      const before = await panel.boundingBox();
      const g = await grip.boundingBox();
      if (before === null || g === null) throw new Error("panel or grip not on screen");
      const sideways = p.id === "properties" || p.id === "ai" ? -40 : 40;
      await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
      await page.mouse.down();
      await page.mouse.move(g.x + g.width / 2 + sideways, g.y + g.height / 2 + 30, { steps: 5 });
      await page.mouse.up();
      const after = await panel.boundingBox();
      expect(after?.width).toBe(before.width + 40);
      await grip.focus();
      await page.keyboard.press("ArrowRight");
      const keyed = await panel.boundingBox();
      expect(keyed?.width).not.toBe(after?.width);
    });
  }

  test("the command line opens above the status bar from its button and its key", async ({
    page,
  }) => {
    const panel = page.locator('[data-panel="commandLine"]');
    await expect(panel).toHaveCount(0);
    await page.keyboard.press("F2");
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(864);
    await page.getByRole("button", { name: "Command line panel" }).click();
    await expect(panel).toHaveCount(0);
  });

  test("the panel buttons are lit, in light green with a green underline, while open", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "Figures panel" });
    // B0.18: Figures starts closed (D-125 item 3); its button opens it, and the pointer leaves.
    await button.click();
    await page.mouse.move(700, 500);
    await expect(button).toHaveCSS("background-color", "rgba(60, 203, 143, 0.22)");
    const lit = await button.evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(lit).toBe("rgba(60, 203, 143, 0.22)");
    const bar = await button
      .locator("[data-underline]")
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(bar).toBe("rgb(60, 203, 143)");
    await button.click();
    await page.mouse.move(700, 500);
    await expect(button).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });

  test("the ribbon has all fourteen tabs, services last and greyed", async ({ page }) => {
    await showPlanned(page);
    const tabs = page.locator('[data-bar="tabs"] [role="tab"]');
    await expect(tabs).toHaveText(RIBBON_TABS.map((t) => t.name));
    for (const name of ["Mechanical", "Electrical", "Plumbing and Fire"]) {
      await expect(page.getByRole("tab", { name })).toHaveAttribute("data-later", "B5");
    }
  });

  test("every group's pop-up lists every tool of its group, with names and phases", async ({
    page,
  }) => {
    await showPlanned(page);
    for (const tab of RIBBON_TABS.filter((t) => t.name !== "File")) {
      await page.getByRole("tab", { name: tab.name, exact: true }).click();
      for (const group of tab.groups) {
        const arrow = page.getByRole("button", { name: `All ${group.label} tools` });
        await arrow.click();
        const dialog = page.getByRole("dialog", { name: `All ${group.label} tools` });
        await expect(dialog).toBeVisible();
        const expected = controls.filter((c) => c.tab === tab.name && c.group === group.name);
        const items = dialog.locator("[data-control]");
        await expect(items).toHaveCount(expected.length);
        for (const c of expected) {
          const item = dialog.locator(`[data-control="${c.id}"]`);
          await expect(item).toContainText(c.label);
          // B0.6 module J: a tool of an arrived phase works and names no phase.
          const later = laterOf(c);
          if (later !== undefined) await expect(item).toContainText(later);
          else if (c.phase !== "now") await expect(item).not.toContainText(c.phase);
        }
        if (tab.name === "Concept" && group.name === "Sketch") {
          await page.screenshot({ path: `${SCREENS}/popup-sketch.png` });
        }
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
      }
    }
  });

  test("the File menu lists every File tool", async ({ page }) => {
    await showPlanned(page);
    await page.getByRole("tab", { name: "File" }).click();
    const menu = page.getByRole("menu", { name: "File" });
    await expect(menu).toBeVisible();
    for (const c of controls.filter((x) => x.tab === "File")) {
      await expect(menu.locator(`[data-control="${c.id}"]`)).toContainText(c.label);
    }
    await page.screenshot({ path: `${SCREENS}/file-menu.png` });
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
  });

  test("the status bar shows level, snap, units, the open views and the window switch", async ({
    page,
  }) => {
    const bar = page.locator('[data-bar="status"]');
    await expect(bar).toContainText("Level: Ground");
    await expect(bar).toContainText("Snap: on");
    await expect(bar).toContainText("Metres");
    const views = bar.getByRole("tablist", { name: "Open views" });
    await expect(views.getByRole("tab")).toHaveText(["Plan: Ground", "3D: South-east"]);
    // The plan alone, from edge to edge; 3D from its tab; both side by side by the button (D-171).
    const plan = page.locator('[data-window="plan"]');
    const three = page.locator('[data-window="3d"]');
    await expect(bar.getByRole("button", { name: "One window" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(three).toHaveCount(0);
    expect(await plan.boundingBox()).toMatchObject({ x: 0, width: 1440 });
    await views.getByRole("tab", { name: "3D: South-east" }).click();
    await expect(plan).toHaveCount(0);
    expect(await three.boundingBox()).toMatchObject({ x: 0, width: 1440 });
    await bothWindows(page);
    await expect(plan).toBeVisible();
    await expect(three).toBeVisible();
    await showPlanned(page);
    await expect(bar.getByRole("button", { name: "Four windows" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("closing a view's tab closes its window; opening it brings both back", async ({ page }) => {
    const bar = page.locator('[data-bar="status"]');
    await bar.getByRole("button", { name: "Close 3D: South-east" }).click();
    await expect(page.locator('[data-window="3d"]')).toHaveCount(0);
    await expect(bar.getByRole("tab")).toHaveText(["Plan: Ground"]);
    await bar.getByRole("button", { name: "Open a view" }).click();
    await page.getByRole("menuitem", { name: "3D: South-east" }).click();
    await expect(page.locator('[data-window="3d"]')).toBeVisible();
  });

  // B0.18 T22, F7 (D-130): the Programme is a view. It always takes the 3D view's window,
  // whatever the order of the tabs; choosing the 3D view closes it; the plan always stays.
  test("the Programme opens from Open a view as a tab in the 3D window's place; its close brings 3D back", async ({
    page,
  }) => {
    const bar = page.locator('[data-bar="status"]');
    await bothWindows(page);
    const plan = page.locator('[data-window="plan"]');
    const three = page.locator('[data-window="3d"]');
    const programme = page.locator('[data-window="programme"]');
    await bar.getByRole("button", { name: "Open a view" }).click();
    await page.getByRole("menuitem", { name: "Programme" }).click();
    await expect(bar.getByRole("tab")).toHaveText(["Plan: Ground", "Programme", "3D: South-east"]);
    await expect(bar.getByRole("tab", { name: "Programme" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(programme).toBeVisible();
    await expect(three).toHaveCount(0);
    const p = await plan.boundingBox();
    const g = await programme.boundingBox();
    // Beside the plan, on its right, where the 3D window was.
    expect(g && p ? g.x - (p.x + p.width) : -1).toBeGreaterThanOrEqual(0);
    await page.screenshot({ path: `${SCREENS}/T22-F7-view-tab.png` });
    await bar.getByRole("button", { name: "Close Programme" }).click();
    await expect(programme).toHaveCount(0);
    await expect(bar.getByRole("tab")).toHaveText(["Plan: Ground", "3D: South-east"]);
    await expect(three.locator("[data-view3d][data-ready]")).toBeVisible();
  });

  test("with the tabs 3D then plan, the Programme takes the 3D window, not the plan's; choosing 3D closes it", async ({
    page,
  }) => {
    const bar = page.locator('[data-bar="status"]');
    await bothWindows(page);
    const plan = page.locator('[data-window="plan"]');
    const three = page.locator('[data-window="3d"]');
    const programme = page.locator('[data-window="programme"]');
    await bar.getByRole("button", { name: "Close Plan: Ground" }).click();
    await bar.getByRole("button", { name: "Open a view" }).click();
    await page.getByRole("menuitem", { name: "Plan: Ground" }).click();
    await expect(bar.getByRole("tab")).toHaveText(["3D: South-east", "Plan: Ground"]);
    await bar.getByRole("button", { name: "Open a view" }).click();
    await page.getByRole("menuitem", { name: "Programme" }).click();
    await expect(programme).toBeVisible();
    await expect(plan).toBeVisible();
    await expect(three).toHaveCount(0);
    await page.screenshot({ path: `${SCREENS}/T22-F7-view-3d-first.png` });
    // The 3D view's tab chosen: the Programme closes and the 3D window comes back, ready.
    await bar.getByRole("tab", { name: "3D: South-east" }).click();
    await expect(programme).toHaveCount(0);
    await expect(bar.getByRole("tab")).toHaveText(["3D: South-east", "Plan: Ground"]);
    await expect(three.locator("[data-view3d][data-ready]")).toBeVisible();
    await expect(plan).toBeVisible();
  });

  test("with the Programme chosen, the ribbon's Wireframe closes it and styles the 3D view", async ({
    page,
  }) => {
    const bar = page.locator('[data-bar="status"]');
    await bothWindows(page);
    const three = page.locator('[data-window="3d"]');
    const programme = page.locator('[data-window="programme"]');
    await bar.getByRole("button", { name: "Open a view" }).click();
    await page.getByRole("menuitem", { name: "Programme" }).click();
    await expect(programme).toBeVisible();
    await page.getByRole("tab", { name: "View", exact: true }).click();
    await page.locator('[data-control="view.visual-style.wireframe"]').first().click();
    await expect(programme).toHaveCount(0);
    await expect(three).toHaveAttribute("data-style", "wireframe");
    await expect(page.locator('[data-window="plan"]')).toHaveAttribute("data-style", "shaded");
  });

  test("in One window, closing the Programme returns to the view shown before it", async ({
    page,
  }) => {
    const bar = page.locator('[data-bar="status"]');
    const three = page.locator('[data-window="3d"]');
    const programme = page.locator('[data-window="programme"]');
    await bar.getByRole("button", { name: "One window" }).click();
    await bar.getByRole("tab", { name: "3D: South-east" }).click();
    await expect(three).toBeVisible();
    await bar.getByRole("button", { name: "Open a view" }).click();
    await page.getByRole("menuitem", { name: "Programme" }).click();
    await expect(programme).toBeVisible();
    await expect(three).toHaveCount(0);
    await bar.getByRole("button", { name: "Close Programme" }).click();
    await expect(programme).toHaveCount(0);
    await expect(three.locator("[data-view3d][data-ready]")).toBeVisible();
    await expect(page.locator('[data-window="plan"]')).toHaveCount(0);

    // With the plan shown before it, the ribbon's Wireframe closes the Programme and shows the
    // 3D view it styles, not the plan (D-130).
    await bar.getByRole("tab", { name: "Plan: Ground" }).click();
    await expect(page.locator('[data-window="plan"]')).toBeVisible();
    await bar.getByRole("button", { name: "Open a view" }).click();
    await page.getByRole("menuitem", { name: "Programme" }).click();
    await expect(programme).toBeVisible();
    await page.getByRole("tab", { name: "View", exact: true }).click();
    await page.locator('[data-control="view.visual-style.wireframe"]').first().click();
    await expect(programme).toHaveCount(0);
    await expect(three).toHaveAttribute("data-style", "wireframe");
    await expect(page.locator('[data-window="plan"]')).toHaveCount(0);
  });

  test("the three screen states: open, collapsed with one key, view only", async ({ page }) => {
    await page.keyboard.press("F4");
    await expect(page.locator("[data-panel]")).toHaveCount(0);
    await expect(page.locator('[data-bar="top"]')).toBeVisible();
    await page.screenshot({ path: `${SCREENS}/collapsed.png` });
    await page.keyboard.press("F4");
    await expect(page.locator('[data-panel="left"]')).toBeVisible();
    await page.getByRole("tab", { name: "View", exact: true }).click();
    await page.locator('[data-control="view.screen-state.view-only"]').click();
    await expect(page.locator('[data-bar="top"]')).toHaveCount(0);
    await expect(page.locator('[data-bar="status"]')).toHaveCount(0);
    await expect(page.locator('[data-window="plan"]')).toBeVisible();
    await page.screenshot({ path: `${SCREENS}/view-only.png` });
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-bar="top"]')).toBeVisible();
  });
});

/*
 * B0.18 checks V35, V36 and V41 (R44, R45, R50; D-121 item 4, D-125 item 3). Each starts from
 * the layout a new person gets: a fresh browser context (every test has its own), signed in on
 * the sign-in screen, and a new project made on the projects page. Everything else is done on
 * screen; the page link is used only for named reads (the selection, `object`, `plan.toScreen`).
 */

/** The screenshots of B0.18's checks: kept with the run's other screenshots, which the pipeline
 * keeps as an artifact, not committed (D-131 item 8). */
const EVIDENCE = SCREENS;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The area two rectangles share, px². */
function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Signs a new person in on screen, makes a project on the projects page and opens it. */
async function newPersonsProject(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await signInByScreen(page, newPerson("layout"));
  await page.getByLabel("New project name").fill("Layout");
  await page.getByRole("button", { name: "Create project" }).click();
  // The new project opens by itself (R13), or from its link on the projects page.
  const ready = page.locator("[data-shell-ready]");
  const link = page.getByRole("link", { name: /Layout/ });
  await expect(ready.or(link).first()).toBeVisible();
  if (!(await ready.isVisible())) await link.click();
  await page.locator("[data-plan][data-ready]").waitFor();
}

/** Uses a ribbon control: from the tool bar, or from its group's pop-up when not shown there. */
async function useControl(page: Page, tab: string, group: string, id: string): Promise<void> {
  await page.getByRole("tab", { name: tab, exact: true }).click();
  const button = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await button.count()) > 0) {
    await button.first().click();
    return;
  }
  await page.getByRole("button", { name: `All ${group} tools` }).click();
  await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
}

/** The open floating panels and their rectangles. */
async function openPanels(page: Page): Promise<{ id: string; r: Rect }[]> {
  return page.locator("section[data-panel]").evaluateAll((all) =>
    all.map((e) => {
      const b = e.getBoundingClientRect();
      return {
        id: e.getAttribute("data-panel") ?? "",
        r: { x: b.x, y: b.y, width: b.width, height: b.height },
      };
    }),
  );
}

/** The points of an element, of its centre and its corners moved 2 px inwards, where
 * `elementFromPoint` finds something other than the element or one of its parts. */
async function coveredPoints(target: Locator): Promise<string[]> {
  return target.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const points: [string, number, number][] = [
      ["centre", b.left + b.width / 2, b.top + b.height / 2],
      ["top left", b.left + 2, b.top + 2],
      ["top right", b.right - 2, b.top + 2],
      ["bottom left", b.left + 2, b.bottom - 2],
      ["bottom right", b.right - 2, b.bottom - 2],
    ];
    return points
      .filter(([, x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return hit === null || !el.contains(hit);
      })
      .map(([name, x, y]) => {
        const hit = document.elementFromPoint(x, y);
        const by = hit?.closest("[data-panel]")?.getAttribute("data-panel") ?? hit?.tagName;
        return `${name} under ${String(by)}`;
      });
  });
}

/** A point of the plan window clear of the left dock: `across` of the way from the dock's
 * right edge to the window's right edge, half-way down. */
async function freePoint(page: Page, across: number): Promise<{ x: number; y: number }> {
  const plan = await page.locator('[data-window="plan"]').boundingBox();
  const left = await page.locator('section[data-panel="left"]').boundingBox();
  if (plan === null) throw new Error("the plan window is not on screen");
  const from = left === null ? plan.x : left.x + left.width;
  return { x: from + (plan.x + plan.width - from) * across, y: plan.y + plan.height / 2 };
}

/** The selected object's identity, once one other than `other` is selected. */
async function selectedId(page: Page, other?: string): Promise<string> {
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection() ?? null)).not.toBeNull();
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).not.toBe(other);
  return (await page.evaluate(() => window.arcazar?.selection())) as string;
}

/** A named question of the core. */
async function ask<T>(page: Page, name: string, args?: unknown): Promise<T> {
  return (await page.evaluate(async ([n, a]) => window.arcazar?.query(n as never, a), [
    name,
    args,
  ] as const)) as T;
}

const leftTabs = (page: Page) =>
  page
    .locator('section[data-panel="left"]')
    .getByRole("tablist", { name: "Left panel" })
    .getByRole("tab");

for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
] as const) {
  test(`V35: Properties is the left dock's third tab, and only Arcazar AI is on the right, at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    await newPersonsProject(page, width, height);
    const tabs = leftTabs(page);
    const props = page.locator('[data-panel="properties"]');

    // A block made on screen: Concept > Box, a click on the plan, Floors 3 in Properties, then
    // Concept > Promote to > Block. The left dock's tabs are read on the way.
    await useControl(page, "Concept", "Sketch", "concept.sketch.box");
    const at = await freePoint(page, 0.5);
    await page.mouse.click(at.x, at.y);
    const block = await selectedId(page);
    await expect(tabs).toHaveText(["Browser", "Layers", "Properties"]);
    await tabs.nth(2).click();
    await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
    const floors = props.getByLabel("Floors", { exact: true });
    await floors.fill("3");
    await floors.press("Enter");
    await useControl(page, "Concept", "Promote to", "concept.promote-to.block");
    await expect
      .poll(async () => (await ask<{ kind: string }>(page, "object", { id: block })).kind)
      .toBe("block");
    await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBe(block);

    // The Properties tab shows the block's values: an element of 3 floors, as typed.
    await expect(props.getByLabel("Kind", { exact: true })).toHaveValue("Element");
    await expect(props.getByLabel("Floors", { exact: true })).toHaveValue("3");
    // The block's Name typed and committed in Properties is stored, read from the core
    // (D-129 item 5: the Name field comes with T14).
    const name = props.getByLabel("Name", { exact: true });
    await name.fill("Tower A");
    await name.press("Enter");
    await expect
      .poll(
        async () =>
          (await ask<{ parameters: { name?: string } }>(page, "object", { id: block })).parameters
            .name,
      )
      .toBe("Tower A");
    await expect(name).toHaveValue("Tower A");
    // No element of the Properties panel lies outside the left dock: each element's shown part
    // (clipped by the scrolling boxes inside the dock, not by the dock itself) is inside it.
    const outside = await props.evaluate((root) => {
      const dockEl = root.closest("section[data-panel]");
      if (dockEl === null) return ["the Properties panel is not inside a dock"];
      const dock = dockEl.getBoundingClientRect();
      const bad: string[] = [];
      for (const el of [root, ...root.querySelectorAll("*")]) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        let [l, t, rt, b] = [r.left, r.top, r.right, r.bottom];
        for (let a = el.parentElement; a !== null && a !== dockEl; a = a.parentElement) {
          const st = getComputedStyle(a);
          if (st.overflowX === "visible" && st.overflowY === "visible") continue;
          const c = a.getBoundingClientRect();
          [l, t, rt, b] = [
            Math.max(l, c.left),
            Math.max(t, c.top),
            Math.min(rt, c.right),
            Math.min(b, c.bottom),
          ];
        }
        if (rt <= l || b <= t) continue;
        const out =
          l < dock.left - 0.5 ||
          t < dock.top - 0.5 ||
          rt > dock.right + 0.5 ||
          b > dock.bottom + 0.5;
        if (out) bad.push(`${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""}`);
      }
      return bad;
    });
    expect(outside).toEqual([]);

    // The Properties panel button opens the left dock on the Properties tab, lit; a second
    // click closes it. (Lit: light green, as the B0.5 layout test reads it.)
    await tabs.nth(0).click();
    await expect(props).toHaveCount(0);
    const button = page.getByRole("button", { name: "Properties panel" });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await button.click();
    await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
    await expect(props).toBeVisible();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await page.mouse.move(at.x, at.y);
    await expect(button).toHaveCSS("background-color", "rgba(60, 203, 143, 0.22)");
    await button.click();
    await expect(page.locator('section[data-panel="left"]')).toHaveCount(0);
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await button.click();
    await expect(props).toBeVisible();

    // View > Windows > Two side by side, the 3D view in the right window.
    await useControl(page, "View", "Windows", "view.windows.two-side-by-side");
    const plan = await page.locator('[data-window="plan"]').boundingBox();
    const three = await page.locator('[data-window="3d"]').boundingBox();
    if (plan === null || three === null) throw new Error("two windows are not on screen");
    expect(three.x).toBeGreaterThan(plan.x);
    // The open panels any part of which lies right of the screen's centre line: Arcazar AI only.
    const right = (await openPanels(page))
      .filter((p) => p.r.x + p.r.width > width / 2)
      .map((p) => p.id);
    expect(right).toEqual(["ai"]);
    await page.screenshot({ path: `${EVIDENCE}/T18-V35-${String(width)}x${String(height)}.png` });

    // Arcazar AI closed by its heading's close button: no open panel overlaps the 3D window.
    await page
      .locator('section[data-panel="ai"]')
      .getByRole("button", { name: "Close Arcazar AI" })
      .click();
    await expect(page.locator('section[data-panel="ai"]')).toHaveCount(0);
    const panels = await openPanels(page);
    expect(panels.length).toBeGreaterThan(0);
    const covered = panels.reduce((sum, p) => sum + overlap(p.r, three), 0);
    expect(covered).toBe(0);
    await page.screenshot({
      path: `${EVIDENCE}/T18-V35-${String(width)}x${String(height)}-ai-closed.png`,
    });
  });
}

test("V36: Figures opens on demand, always in the same place, clear of the left dock's tabs", async ({
  page,
}) => {
  await newPersonsProject(page, 1366, 768);
  const figures = page.locator('[data-panel="figures"]');
  await expect(figures).toHaveCount(0);

  await page.getByRole("button", { name: "Figures panel" }).click();
  await expect(figures).toBeVisible();
  const first = await figures.boundingBox();
  if (first === null) throw new Error("Figures is not on screen");
  // At the bottom left: the dock gap of 8 px from the left edge, and 8 px above the 28 px
  // status bar, so its bottom edge is at 768 - 28 - 8 = 732.
  expect(first.x).toBe(8);
  expect(first.y + first.height).toBe(732);
  await figures.getByRole("button", { name: "Close Figures" }).click();
  await expect(figures).toHaveCount(0);

  await useControl(page, "Analyze", "Analyze", "analyze.analyze.figures");
  await expect(figures).toBeVisible();
  const second = await figures.boundingBox();
  if (second === null) throw new Error("Figures is not on screen");
  for (const k of ["x", "y", "width", "height"] as const) {
    expect(Math.abs(second[k] - first[k]), k).toBeLessThanOrEqual(1);
  }

  // While it is open the left dock's tab strip is wholly visible, and each tab can be clicked.
  const tabs = leftTabs(page);
  await expect(tabs).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    expect(await coveredPoints(tabs.nth(i)), `tab ${String(i + 1)}`).toEqual([]);
    await tabs.nth(i).click();
    await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
  }
  await page.screenshot({ path: `${EVIDENCE}/T18-V36-1366x768.png` });

  await page.getByRole("button", { name: "Figures panel" }).click();
  await expect(figures).toHaveCount(0);
});

/** Tools whose options bar has fields in a new project (the room tools need a level first):
 * their tab, group and control. */
const OPTION_TOOLS: [string, string, string][] = [
  ["Concept", "Sketch", "concept.sketch.box"],
  ["Concept", "Sketch", "concept.sketch.bubble"],
  ["Architecture", "Datum", "architecture.datum.grid"],
];

for (const [width, height] of [
  [1366, 768],
  [1440, 900],
] as const) {
  test(`V41: the options bar and the framing after a reload are clear of panels, at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    await newPersonsProject(page, width, height);
    const size = `${String(width)}x${String(height)}`;

    // Every field and button of each options bar can be clicked at its centre and corners.
    for (const [tab, group, id] of OPTION_TOOLS) {
      await useControl(page, tab, group, id);
      const bar = page.locator("[data-tool-options]");
      await expect(bar).toBeVisible();
      // A field drawn as cells of the bar's grid (`display: contents`) has no box of its own:
      // its label and its input are found as parts.
      const all = await bar.locator("label.field, .field-label, button, select, input").all();
      const parts: Locator[] = [];
      for (const part of all) {
        if ((await part.evaluate((e) => getComputedStyle(e).display)) !== "contents") {
          parts.push(part);
        }
      }
      expect(parts.length, id).toBeGreaterThan(0);
      for (const part of parts) {
        const name = (await part.textContent()) ?? (await part.getAttribute("aria-label"));
        expect(await coveredPoints(part), `${id}: ${String(name)}`).toEqual([]);
      }
      if (id === "concept.sketch.box") {
        await page.screenshot({ path: `${EVIDENCE}/T18-V41-${size}-box.png` });
      }
      await page.keyboard.press("Escape");
    }

    // The plan dragged 400 px to the right first, as a person moves the drawing, so that the
    // boxes do not sit where the plan's first view would show them; then two boxes placed on
    // screen, and the page reloaded.
    const from = await freePoint(page, 0.1);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 400, from.y, { steps: 10 });
    await page.mouse.up();
    await useControl(page, "Concept", "Sketch", "concept.sketch.box");
    const a = await freePoint(page, 0.3);
    await page.mouse.click(a.x, a.y);
    const first = await selectedId(page);
    const b = await freePoint(page, 0.8);
    await page.mouse.click(b.x, b.y);
    const second = await selectedId(page, first);
    await inStep(page);
    await page.reload();
    await page.locator("[data-plan][data-ready]").waitFor();
    // The plan's link is back once its named read `plan.camera` answers.
    await expect
      .poll(() => page.evaluate(() => window.arcazar?.plan?.camera() !== undefined))
      .toBe(true);

    // Each box's screen rectangle, from its corners in metres through `plan.toScreen`.
    const rectOf = async (id: string): Promise<Rect> => {
      const o = await ask<{
        parameters: { shape: { box: { centre: [number, number]; width: number; depth: number } } };
      }>(page, "object", { id });
      const { centre, width: w, depth: d } = o.parameters.shape.box;
      const corners = await page.evaluate(
        ([cx, cy, hw, hd]) =>
          [
            [cx - hw, cy - hd],
            [cx + hw, cy + hd],
          ].map(([x, y]) => window.arcazar?.plan?.toScreen(x ?? 0, y ?? 0)),
        [centre[0], centre[1], w / 2, d / 2] as const,
      );
      const [p, q] = corners;
      if (p === undefined || q === undefined) throw new Error("the plan has no test hook");
      return {
        x: Math.min(p.x, q.x),
        y: Math.min(p.y, q.y),
        width: Math.abs(q.x - p.x),
        height: Math.abs(q.y - p.y),
      };
    };
    const problems = async (): Promise<string[]> => {
      const win = await page.locator('[data-window="plan"]').boundingBox();
      if (win === null) return ["the plan window is not on screen"];
      const panels = await openPanels(page);
      const out: string[] = [];
      for (const id of [first, second]) {
        const r = await rectOf(id);
        const inside =
          r.x >= win.x - 0.5 &&
          r.y >= win.y - 0.5 &&
          r.x + r.width <= win.x + win.width + 0.5 &&
          r.y + r.height <= win.y + win.height + 0.5;
        if (!inside) out.push(`${id} not inside the main window`);
        for (const p of panels) {
          if (overlap(r, p.r) > 0) out.push(`${id} under ${p.id}`);
        }
      }
      return out;
    };
    await expect.poll(problems).toEqual([]);
    await page.screenshot({ path: `${EVIDENCE}/T18-V41-${size}-reload.png` });
  });
}

/*
 * B0.18 checks V13 and V16 (R17, R20; faults 8 and 15). Each starts from the layout a new person
 * gets, as above, and is done on screen only.
 */

test("V13: after an action that succeeds, the status bar holds no text of an earlier refusal", async ({
  page,
}) => {
  await newPersonsProject(page, 1440, 900);
  const status = page.locator("[data-status-message]");
  // A box made on screen, and its Properties shown in the left dock.
  await useControl(page, "Concept", "Sketch", "concept.sketch.box");
  const at = await freePoint(page, 0.5);
  await page.mouse.click(at.x, at.y);
  await selectedId(page);
  await leftTabs(page).nth(2).click();
  const width = page.locator('[data-panel="properties"]').getByLabel("Width", { exact: true });
  // Refused: a width of nought. The core says why, and the status bar shows it.
  await width.fill("0");
  await width.press("Enter");
  await expect(status).toContainText(/width 0/i);
  const refusal = (await status.textContent()) ?? "";
  expect(refusal.length).toBeGreaterThan(0);
  // Succeeds: a width of 12 m, which the box then has.
  await width.fill("12");
  await width.press("Enter");
  await expect(width).toHaveValue(/^12(\.0+)? m$/);
  // The refusal's text is gone from the status bar.
  await expect(status).not.toContainText(refusal);
  await expect(status).not.toContainText(/width 0/i);
  await page.screenshot({ path: `${EVIDENCE}/T16-V13-status-cleared.png` });
});

for (const [width, height] of [
  [1366, 768],
  [1440, 900],
] as const) {
  test(`V16: the open floating panels cover at most 25% of the main window, at ${String(width)} by ${String(height)}`, async ({
    page,
  }) => {
    await newPersonsProject(page, width, height);
    const main = await page.locator(".windows").boundingBox();
    if (main === null) throw new Error("the main window is not on screen");
    // Each open panel's rectangle cut to the main window; then the area of their union, so an
    // overlap is counted once: the plane is cut at every panel edge, and each cell inside any
    // panel is added.
    const cut = (await openPanels(page))
      .map((p) => {
        const x0 = Math.max(p.r.x, main.x);
        const y0 = Math.max(p.r.y, main.y);
        const x1 = Math.min(p.r.x + p.r.width, main.x + main.width);
        const y1 = Math.min(p.r.y + p.r.height, main.y + main.height);
        return { id: p.id, x0, y0, x1, y1 };
      })
      .filter((r) => r.x1 > r.x0 && r.y1 > r.y0);
    expect(cut.length).toBeGreaterThan(0);
    const xs = [...new Set(cut.flatMap((r) => [r.x0, r.x1]))].sort((a, b) => a - b);
    const ys = [...new Set(cut.flatMap((r) => [r.y0, r.y1]))].sort((a, b) => a - b);
    let covered = 0;
    for (let i = 0; i + 1 < xs.length; i++) {
      for (let j = 0; j + 1 < ys.length; j++) {
        const [xa, xb, ya, yb] = [xs[i] ?? 0, xs[i + 1] ?? 0, ys[j] ?? 0, ys[j + 1] ?? 0];
        if (cut.some((r) => r.x0 <= xa && xb <= r.x1 && r.y0 <= ya && yb <= r.y1)) {
          covered += (xb - xa) * (yb - ya);
        }
      }
    }
    const share = covered / (main.width * main.height);
    // The measurement, for the log.
    console.log(
      `V16 ${String(width)}x${String(height)}: ${cut.map((r) => `${r.id} ${String(r.x1 - r.x0)}x${String(r.y1 - r.y0)}`).join(", ")}; covered ${String(covered)} of ${String(main.width * main.height)} px² = ${share.toFixed(4)}`,
    );
    // At most a quarter of the main window: covered ≤ 0.25 × width × height.
    expect(
      share,
      `panels ${cut.map((r) => r.id).join(", ")} cover ${share.toFixed(3)}`,
    ).toBeLessThanOrEqual(0.25);
    await page.screenshot({
      path: `${EVIDENCE}/T16-V16-${String(width)}x${String(height)}.png`,
    });
  });
}

// B0.18 T22, F7 (D-130): a project switch closes the Programme; the Programme is not offered in
// Open a view while web.programme is switched off for the session (the session setting
// `arcazar.off`, as V18 of programme.spec sets it: no screen control switches a module).
test("a project switch closes the Programme", async ({ page }) => {
  test.setTimeout(90_000);
  const who = await signIn(page.request);
  const first = await createProject(page.request, who, "Programme switch one");
  await createProject(page.request, who, "Programme switch two");
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInPage(page, who);
  await page.goto(`/projects/${first}`);
  await linkReady(page);
  await bothWindows(page);
  const bar = page.locator('[data-bar="status"]');
  await bar.getByRole("button", { name: "Open a view" }).click();
  await page.getByRole("menuitem", { name: "Programme" }).click();
  await expect(page.locator('[data-window="programme"]')).toBeVisible();
  await page.getByRole("button", { name: "Switch project" }).click();
  await page.getByRole("menuitem", { name: "Programme switch two" }).click();
  await linkReady(page);
  await expect(page.getByRole("button", { name: "Switch project" })).toContainText(
    "Programme switch two",
  );
  await expect(page.locator('[data-window="programme"]')).toHaveCount(0);
  await expect(bar.getByRole("tab")).toHaveText(["Plan: Ground", "3D: South-east"]);
  await expect(page.locator('[data-window="3d"] [data-view3d][data-ready]')).toBeVisible();
});

test("Open a view does not offer the Programme while web.programme is switched off", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("arcazar.off", "web.programme");
  });
  await openWorkspace(page);
  const bar = page.locator('[data-bar="status"]');
  await bar.getByRole("button", { name: "Open a view" }).click();
  const menu = page.getByRole("menu", { name: "Open a view" });
  await expect(menu.getByRole("menuitem", { name: "Plan: Ground" })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Programme" })).toHaveCount(0);
});

test.describe("The page is always whole and never moves (Prakash, 2026-12-22)", () => {
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
    [1024, 700],
    [800, 600],
  ] as const) {
    test(`at ${String(width)} by ${String(height)}`, async ({ page }) => {
      await openWorkspace(page);
      await page.setViewportSize({ width, height });
      const frame = page.locator(".workspace");
      const whole = { x: 0, y: 0, width, height };
      await expect.poll(() => frame.boundingBox()).toEqual(whole);
      // What the browser does when a control takes the keyboard, for every control there is.
      const moved = await page.evaluate(() => {
        for (const e of document.querySelectorAll<HTMLElement>(
          "button, input, select, [tabindex]",
        )) {
          e.focus();
          e.scrollIntoView({ block: "start", inline: "start" });
        }
        const strips = ".panel-body, .tabs-ribbon";
        return [...document.querySelectorAll("*")]
          .filter((e) => (e.scrollLeft !== 0 || e.scrollTop !== 0) && !e.matches(strips))
          .map((e) => `${e.tagName}.${e.className} ${String(e.scrollLeft)},${String(e.scrollTop)}`);
      });
      expect(moved).toEqual([]);
      expect(await frame.boundingBox()).toEqual(whole);
      // The bars reach from edge to edge, and the panel buttons are inside the page.
      for (const bar of ["top", "tabs", "tools", "status"]) {
        const box = await page.locator(`[data-bar="${bar}"]`).boundingBox();
        expect(box, bar).toMatchObject({ x: 0, width });
      }
      const buttons = page.getByRole("group", { name: "Panels" }).getByRole("button");
      for (const b of await buttons.all()) {
        const box = await b.boundingBox();
        expect((box?.x ?? width) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      }
      // The last tab can be reached, and is then in sight.
      const last = page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab").last();
      await last.click();
      const [tab, group] = [
        await last.boundingBox(),
        await page.getByRole("group", { name: "Panels" }).boundingBox(),
      ];
      expect((tab?.x ?? width) + (tab?.width ?? 0)).toBeLessThanOrEqual((group?.x ?? 0) + 0.5);
      await page.screenshot({ path: `${SCREENS}/whole-page-${String(width)}.png` });
    });
  }
});
