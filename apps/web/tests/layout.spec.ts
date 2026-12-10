/**
 * B0.5 check V21: the workspace matches the approved layout (R22, D-040).
 * Bar heights 40, 32, 64 and 28 px at 1440 by 900; the docks; every panel minimises, closes,
 * reopens from its button and resizes by its corner; every group's pop-up lists every tool.
 */
import { expect, test } from "@playwright/test";
import { controls, RIBBON_TABS } from "../src/shell/commands.js";
import { heightOf, openWorkspace, SCREENS } from "./workspace.js";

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
  // Left dock: 8 px in, 8 px under the ribbon (top 136 + 8), 260 px wide. Right dock mirrors it.
  const left = await page.locator('[data-panel="left"]').boundingBox();
  expect(left).toMatchObject({ x: 8, y: 144, width: 260 });
  const figures = await page.locator('[data-panel="figures"]').boundingBox();
  expect(figures?.x).toBe(8);
  expect(figures?.width).toBe(260);
  // Figures sits 8 px above the 28 px status bar: its bottom edge is at 900 - 28 - 8 = 864.
  expect((figures?.y ?? 0) + (figures?.height ?? 0)).toBe(864);
  const props = await page.locator('[data-panel="properties"]').boundingBox();
  expect((props?.x ?? 0) + (props?.width ?? 0)).toBe(1432);
  expect(props?.y).toBe(144);
  expect(props?.width).toBe(260);
  const ai = await page.locator('[data-panel="ai"]').boundingBox();
  expect((ai?.x ?? 0) + (ai?.width ?? 0)).toBe(1432);
  expect((ai?.y ?? 0) + (ai?.height ?? 0)).toBe(864);
  await expect(page.locator('[data-panel="left"]')).toContainText("Project browser");
  await expect(page.locator('[data-panel="left"]')).toContainText("Layers");
});

test("every panel has a solid heading over a glass body", async ({ page }) => {
  for (const id of ["left", "figures", "properties", "ai"]) {
    const panel = page.locator(`[data-panel="${id}"]`);
    const head = panel.locator("[data-panel-head]");
    const headBg = await head.evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(headBg, `${id} heading`).toBe("rgb(0, 0, 0)");
    const bodyBg = await panel.evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(bodyBg, `${id} body`).toBe("rgba(30, 30, 30, 0.5)");
    const blur = await panel.evaluate((e) => getComputedStyle(e).backdropFilter);
    expect(blur, `${id} blur`).toBe("blur(8px)");
  }
});

const PANELS: { id: string; button: string; name: string }[] = [
  { id: "left", button: "Project browser", name: "Project browser" },
  { id: "figures", button: "Figures", name: "Figures" },
  { id: "properties", button: "Properties", name: "Properties" },
  { id: "ai", button: "Arcazar AI", name: "Arcazar AI" },
];

for (const p of PANELS) {
  test(`the ${p.name} panel minimises, closes, reopens and resizes`, async ({ page }) => {
    const panel = page.locator(`[data-panel="${p.id}"]`);
    const button = page.getByRole("button", { name: `${p.button} panel` });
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
  const tabs = page.locator('[data-bar="tabs"] [role="tab"]');
  await expect(tabs).toHaveText(RIBBON_TABS.map((t) => t.name));
  for (const name of ["Mechanical", "Electrical", "Plumbing and Fire"]) {
    await expect(page.getByRole("tab", { name })).toHaveAttribute("data-later", "B5");
  }
});

test("every group's pop-up lists every tool of its group, with names and phases", async ({
  page,
}) => {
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
        if (c.phase !== "now") await expect(item).toContainText(c.phase);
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
  await expect(bar.getByRole("button", { name: "One window" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "Two windows side by side" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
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
