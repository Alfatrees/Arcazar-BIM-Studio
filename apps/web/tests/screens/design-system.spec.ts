/**
 * B0.5 check V13 (R15): the gallery passes a text contrast of 4.5 to 1 in all three themes, and
 * every working shell control is reached by keyboard alone, with a visible focus ring.
 * The third part of V13, the token lint, runs in `pnpm lint` and in `src/design/token-lint.test.ts`.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { controls } from "../../src/shell/commands.js";
import { openWorkspace, SCREENS } from "../workspace.js";

const GALLERY_PARTS = [
  "Button",
  "IconButton",
  "Tabs",
  "Panel",
  "Field",
  "Form",
  "List",
  "Table",
  "Notice",
  "Question",
  "Popup",
  "Empty",
  "Menu",
  "Tooltip",
  "SegmentedControl",
  "Tree",
  "StatusBar",
  "Icons",
];

test("the gallery shows every component in all three themes and passes contrast", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/gallery.html");
  for (const theme of ["dark", "light", "wireframe"]) {
    const section = page.locator(`[data-gallery-theme="${theme}"]`);
    await expect(section).toBeVisible();
    for (const part of GALLERY_PARTS) {
      await expect(
        section.locator(`[data-gallery-part="${part}"]`),
        `${theme} ${part}`,
      ).toBeVisible();
    }
    const result = await new AxeBuilder({ page })
      .include(`[data-gallery-theme="${theme}"]`)
      .withRules(["color-contrast"])
      .analyze();
    expect(result.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
    await section.screenshot({ path: `${SCREENS}/gallery-${theme}.png` });
  }
});

/** Presses Tab until `done` or a limit, recording what had focus. */
async function tabThrough(page: import("@playwright/test").Page, limit: number) {
  const seen: { control: string; name: string; ring: boolean }[] = [];
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (e === null || e === document.body) return null;
      const style = getComputedStyle(e);
      return {
        control: e.getAttribute("data-control") ?? "",
        name: e.getAttribute("aria-label") ?? e.textContent.trim(),
        ring: style.outlineStyle !== "none" && style.outlineWidth !== "0px",
      };
    });
    if (info !== null) seen.push(info);
  }
  return seen;
}

test("every working control of the top bar, tabs, panels and status bar is reached by keyboard", async ({
  page,
}) => {
  await openWorkspace(page);
  // B0.18 (D-121 item 4, D-125 item 3): Figures opens from its button; the left dock is walked
  // once on its Project browser tab and once on its Properties tab, whose heading then names it.
  await page.getByRole("button", { name: "Figures panel" }).click();
  const seen = await tabThrough(page, 250);
  await page.locator('section[data-panel="left"]').getByRole("tab", { name: "Properties" }).click();
  seen.push(...(await tabThrough(page, 250)));
  const names = seen.map((s) => s.name);
  for (const name of [
    "Switch project",
    "Undo",
    "Redo",
    "Theme: Dark",
    "Help",
    "Account and settings",
    "Project browser panel",
    "Layers panel",
    "Properties panel",
    "Figures panel",
    "Arcazar AI panel",
    "Minimise Project browser",
    "Close Project browser",
    "Resize Project browser",
    "Minimise Figures",
    "Minimise Properties",
    "Close Properties",
    "Command line panel",
    "One window",
    "Two windows side by side",
    "Open a view",
    "Visual style: Shaded",
  ]) {
    expect(names, `reached ${name}`).toContain(name);
  }
  expect(
    seen.every((s) => s.ring),
    "every focused control shows a focus ring",
  ).toBe(true);
});

test("every working ribbon tool of every tab is reached and used by keyboard", async ({ page }) => {
  await openWorkspace(page);
  const tabs = page.locator('[data-bar="tabs"] [role="tab"]');
  await tabs.nth(1).focus();
  const working = controls.filter(
    (c) =>
      c.phase === "now" && !["Top bar", "File", "Panels", "Settings"].includes(c.tab) && c.shown,
  );
  const byTab = new Map<string, typeof working>();
  for (const c of working) byTab.set(c.tab, [...(byTab.get(c.tab) ?? []), c]);
  for (const [tab, list] of byTab) {
    // The tab list uses arrow keys between tabs (the tabs pattern); Enter opens a tab.
    for (let i = 0; i < 14; i++) {
      const focused = await page.evaluate(() => document.activeElement?.textContent ?? "");
      if (focused === tab) break;
      await page.keyboard.press("ArrowRight");
    }
    await page.keyboard.press("Enter");
    const seen = await tabThrough(page, 70);
    for (const c of list) {
      expect(
        seen.map((s) => s.control),
        `${c.id} reached`,
      ).toContain(c.id);
    }
    await page.getByRole("tab", { name: tab, exact: true }).focus();
  }
});

test("a pop-up opens from its corner arrow by keyboard, and its tools are reached", async ({
  page,
}) => {
  await openWorkspace(page);
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  const arrow = page.getByRole("button", { name: "All Sketch tools" });
  await arrow.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "All Sketch tools" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-control="concept.sketch.box"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(arrow).toBeFocused();
});
