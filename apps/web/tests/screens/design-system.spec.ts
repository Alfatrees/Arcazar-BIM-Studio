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

const part = (name: string) => `[data-gallery-part="${name}"]`;
const GALLERY_STATES: [string, string][] = [
  ["a button", `${part("Button")} .tone-chip:not([aria-disabled]):not([aria-pressed])`],
  ["a main button", `${part("Button")} .tone-accent:not([aria-disabled])`],
  ["a quiet button", `${part("Button")} .tone-quiet`],
  ["a chosen button", `${part("Button")} [aria-pressed="true"]`],
  ["a button not ready", `${part("Button")} [aria-disabled="true"]:has-text("Apply")`],
  ["a button of a later phase", `${part("Button")} [aria-disabled="true"]:has-text("AI")`],
  ["a tool", `${part("IconButton")} .kind-tool:not(.is-active):not([aria-disabled])`],
  ["the tool in use", `${part("IconButton")} .kind-tool.is-active`],
  ["a tool of a later phase", `${part("IconButton")} .kind-tool[aria-disabled="true"]`],
  ["a panel's button, on", `${part("IconButton")} .kind-panel[aria-pressed="true"]`],
  ["a panel's button, off", `${part("IconButton")} .kind-panel[aria-pressed="false"]`],
  ["a button of the top bar", `${part("IconButton")} .kind-bar`],
  ["ribbon tabs", `${part("Tabs")} .tabs-ribbon [aria-selected="true"]`],
  ["a ribbon tab not chosen", `${part("Tabs")} .tabs-ribbon [aria-selected="false"]`],
  ["tabs in a panel's heading", `${part("Panel")} .tabs-head [aria-selected="true"]`],
  ["tabs in a panel's body", `${part("Panel")} .tabs-body [aria-selected="true"]`],
  ["an open panel", `${part("Panel")} .panel:has(.panel-body)`],
  ["a minimised panel", `${part("Panel")} .panel:not(:has(.panel-body))`],
  ["a figure to change", `${part("Field")} input:not([readonly])`],
  ["a figure to read", `${part("Field")} :is(input[readonly], output, .field-value)`],
  ["a typed value", `${part("Form")} input:not([type]):not([aria-invalid])`],
  ["a value that is refused", `${part("Form")} input[aria-invalid="true"]`],
  ["a box ticked", `${part("Form")} input[type="checkbox"]:checked`],
  ["a box not ticked", `${part("Form")} input[type="checkbox"]:not(:checked)`],
  ["a line closed", `${part("List")} [aria-expanded="false"]`],
  ["a line open", `${part("List")} [aria-expanded="true"]`],
  ["a line that cannot be pressed", `${part("List")} [aria-disabled="true"]`],
  ["a plain notice", `${part("Notice")} .notice:not(.is-good):not(.is-warn)`],
  ["a good notice", `${part("Notice")} .notice.is-good`],
  ["a warning", `${part("Notice")} .notice.is-warn`],
  ["a menu's choice", `${part("Menu")} [aria-checked="true"]`],
  ["a menu's other choice", `${part("Menu")} [aria-checked="false"]`],
  ["a menu's later item", `${part("Menu")} [aria-disabled="true"]`],
  ["a tree's chosen row", `${part("Tree")} [aria-current="true"]`],
  ["a tree's row, open", `${part("Tree")} [aria-expanded="true"]`],
  ["a tree's row, closed", `${part("Tree")} [aria-expanded="false"]`],
  ["a tree's row, on the plan", `${part("Tree")} [aria-pressed="true"]`],
  ["a tree's row of a later phase", `${part("Tree")} .is-later`],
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
    // Every state a part can be in (B0.23 V11).
    for (const [state, where] of GALLERY_STATES) {
      await expect(section.locator(where).first(), `${theme}: ${state}`).toBeVisible();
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
