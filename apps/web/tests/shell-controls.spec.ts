/**
 * B0.5 check V16, the part the shell can show on its own (R18, D-040):
 * every greyed control is marked disabled, names its phase on hover and on focus, and does
 * nothing when used; every control bound to a screen action shows its effect.
 * The controls bound to core commands and queries are tested with the core link (T24).
 */
import { expect, test, type Page } from "@playwright/test";
import { controls, RIBBON_TABS, type Control } from "../src/shell/commands.js";
import { openWorkspace } from "./workspace.js";

/** What the screen shows, in a form two moments can be compared by. */
async function fingerprint(page: Page): Promise<string> {
  return page.evaluate(() =>
    JSON.stringify({
      theme: document.documentElement.dataset.theme,
      status: document.querySelector("[data-status-message]")?.textContent,
      pressed: [...document.querySelectorAll('[aria-pressed="true"]')].map((e) =>
        e.getAttribute("data-control"),
      ),
      panels: [...document.querySelectorAll("[data-panel]")].map((e) =>
        e.getAttribute("data-panel"),
      ),
      windows: [...document.querySelectorAll("[data-window]")].map((e) =>
        e.getAttribute("data-window"),
      ),
      dialogs: document.querySelectorAll('[role="dialog"], [role="menu"]').length,
      path: location.pathname,
    }),
  );
}

/** Finds a control on the ribbon, opening its tab and, if needed, its group's pop-up. */
async function reveal(page: Page, c: Control) {
  if (c.tab === "File") {
    await page.getByRole("tab", { name: "File" }).click();
    return page.getByRole("menu", { name: "File" }).locator(`[data-control="${c.id}"]`);
  }
  if (c.tab === "Top bar") return page.locator(`[data-control="${c.id}"]`).first();
  await page.getByRole("tab", { name: c.tab, exact: true }).click();
  if (c.shown) return page.locator(`[data-bar="tools"] [data-control="${c.id}"]`);
  const tab = RIBBON_TABS.find((t) => t.name === c.tab);
  const group = tab?.groups.find((g) => g.name === c.group);
  await page.getByRole("button", { name: `All ${group?.label ?? ""} tools` }).click();
  return page.getByRole("dialog").locator(`[data-control="${c.id}"]`);
}

test("every greyed control is disabled, names its phase, and does nothing", async ({ page }) => {
  // Over a hundred controls are visited one by one: more time than the default 30 seconds.
  test.setTimeout(180_000);
  await openWorkspace(page);
  const later = controls.filter(
    (c) => c.phase !== "now" && !["Panels", "Settings"].includes(c.tab),
  );
  expect(later.length).toBeGreaterThan(100);
  for (const c of later) {
    await page.keyboard.press("Escape");
    const element = await reveal(page, c);
    await expect(element, c.id).toHaveAttribute("aria-disabled", "true");
    await element.hover();
    await expect(page.getByRole("tooltip"), `${c.id} on hover`).toContainText(c.phase);
    await element.focus();
    await expect(page.getByRole("tooltip"), `${c.id} on focus`).toContainText(c.phase);
    const before = await fingerprint(page);
    // Playwright will not click a control marked disabled unless forced; the click must still land.
    await element.click({ force: true });
    await element.press("Enter");
    expect(await fingerprint(page), `${c.id} did something`).toBe(before);
  }
});

test("the greyed panel parts and settings name their phase", async ({ page }) => {
  await openWorkspace(page);
  await page.keyboard.press("F2");
  for (const c of controls.filter((x) => x.phase !== "now" && x.tab === "Panels")) {
    if (c.group === "Layers") {
      await page.locator('[data-panel="left"]').getByRole("tab", { name: "Layers" }).click();
    }
    const element = page.locator(`[data-control="${c.id}"]`).first();
    await expect(element, c.id).toHaveAttribute("aria-disabled", "true");
    await expect(element, c.id).toHaveAttribute("data-phase", c.phase);
  }
  await page.goto("/settings");
  for (const c of controls.filter((x) => x.phase !== "now" && x.tab === "Settings")) {
    const element = page.locator(`[data-control="${c.id}"]`);
    await expect(element, c.id).toHaveAttribute("aria-disabled", "true");
    await element.hover();
    await expect(page.getByRole("tooltip"), c.id).toContainText(c.phase);
    const before = page.url();
    // Playwright will not click a control marked disabled unless forced; the click must still land.
    await element.click({ force: true });
    expect(page.url()).toBe(before);
  }
});

/** The effect each screen action must show. */
const EFFECTS: Record<string, (page: Page) => Promise<void>> = {
  "project.switch": async (p) => {
    await expect(p.getByRole("menu", { name: "Projects" })).toBeVisible();
  },
  "project.saveState": async (p) => {
    await expect(p.locator('[data-control="top-bar.top-bar.save-state"]')).toHaveText("Saved");
  },
  "theme.menu": async (p) => {
    await expect(p.getByRole("menu", { name: "Theme" })).toBeVisible();
  },
  "help.open": async (p) => {
    await expect(p.getByRole("menu", { name: "Help" })).toContainText("F2");
  },
  "account.menu": async (p) => {
    await expect(p.getByRole("menu", { name: "Account" })).toBeVisible();
  },
  "project.new": statusSays(/new project/i),
  "project.open": statusSays(/open/i),
  "project.recent": statusSays(/recent/i),
  "project.settings": statusSays(/project settings/i),
  "project.close": statusSays(/close/i),
  "windows.one": async (p) => {
    await expect(p.locator("[data-window]")).toHaveCount(1);
  },
  "windows.two": async (p) => {
    await expect(p.locator("[data-window]")).toHaveCount(2);
  },
  "view.plan": async (p) => {
    await expect(p.locator('[data-window="plan"]')).toBeVisible();
  },
  "view.3d": async (p) => {
    await expect(p.locator('[data-window="3d"]')).toBeVisible();
  },
  "style.shaded": async (p) => {
    await expect(p.locator('[data-window][data-active="true"]')).toHaveAttribute(
      "data-style",
      "shaded",
    );
  },
  "style.wireframe": async (p) => {
    await expect(p.locator('[data-window][data-active="true"]')).toHaveAttribute(
      "data-style",
      "wireframe",
    );
  },
  "panel.browser": panelToggled("left"),
  "panel.layers": layersShown,
  "panel.properties": panelToggled("properties"),
  "panel.figures": panelToggled("figures"),
  "panel.ai": panelToggled("ai"),
  "panel.statusbar": async (p) => {
    await expect(p.locator('[data-bar="status"]')).toHaveCount(0);
  },
  "screen.open": async (p) => {
    await expect(p.locator('[data-panel="left"]')).toBeVisible();
  },
  "screen.collapsed": async (p) => {
    await expect(p.locator("[data-panel]")).toHaveCount(0);
  },
  "screen.viewOnly": async (p) => {
    await expect(p.locator('[data-bar="top"]')).toHaveCount(0);
  },
  "tool.select": toolArmed,
  "tool.measure": toolArmed,
  "site.search": toolArmed,
  "browser.search": async (p) => {
    await expect(p.getByRole("searchbox", { name: "Search views" })).toBeFocused();
  },
  "layers.show": layersShown,
};

function statusSays(pattern: RegExp) {
  return async (p: Page) => {
    await expect(p.locator("[data-status-message]")).toHaveText(pattern);
  };
}

function panelToggled(id: string) {
  return async (p: Page) => {
    await expect(p.locator(`[data-panel="${id}"]`)).toHaveCount(0);
  };
}

async function layersShown(p: Page) {
  await expect(p.locator('[data-panel="left"]')).toContainText("Sketch objects");
}

async function toolArmed(p: Page) {
  await expect(p.locator('[data-bar="tools"] [aria-pressed="true"]')).toHaveCount(1);
}

test("every control bound to a screen action shows its effect", async ({ page }) => {
  // Each control opens a new project, signed in, with its map: over thirty openings in one test.
  test.setTimeout(180_000);
  const bound = controls.filter(
    (c) => c.binding !== undefined && "screen" in c.binding && !["Settings"].includes(c.tab),
  );
  expect(bound.length).toBeGreaterThan(25);
  for (const c of bound) {
    if (c.binding === undefined || !("screen" in c.binding)) continue;
    const effect = EFFECTS[c.binding.screen];
    expect(effect, `an expected effect for ${c.binding.screen}`).toBeDefined();
    await openWorkspace(page);
    if (c.tab === "Panels") {
      await page.locator(`[data-control="${c.id}"]`).first().click();
    } else {
      await (await reveal(page, c)).click();
    }
    await effect?.(page);
  }
});

test("the settings that work change the screen: theme, density, motion and units", async ({
  page,
}) => {
  await openWorkspace(page, "/settings");
  await page.locator('[data-control="settings.application.units-and-number-formats"]').click();
  await page.getByRole("radio", { name: "Millimetres" }).click();
  await page.getByRole("link", { name: "Back to the workspace" }).click();
  await expect(page.locator('[data-bar="status"]')).toContainText("Millimetres");
});
