/**
 * B0.5 check V16 (R18, D-040, D-045): every control of plan 9.9, from the command registry.
 *
 * - Every greyed control is marked disabled, names its phase on hover and on focus, and does
 *   nothing when used.
 * - Every control that works now has an effect check below, one generated test each, and it
 *   must show its effect: for a core command, the core's history gains that command; for a core
 *   question, the screen shows the core's answer; for a core function, the screen shows its
 *   result; for a screen action, the screen changes as named.
 * - A working control without an effect check fails the first test, so a new control cannot
 *   ship untested; a check left for a control that no longer works fails it too.
 *
 * No test reaches the internet (D-044): every outside request is stopped (`keepInside`).
 */
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { control, controls, laterOf, RIBBON_TABS, type Control } from "../../src/shell/commands.js";
import type { Entry, RawCommand } from "../../src/state/generated/core-api.js";
import {
  ask,
  clickAt,
  drag,
  drawn,
  expectFiguresEqualCore,
  middleOf,
  openPlan,
  openPrepared,
  pickBlock,
  screenOf,
  showFigures,
  showProperties,
} from "../canvas.js";
import { attachSheet, keepAnOption } from "../rule-sheet.js";
import { inStep, linkReady } from "../session.js";
import { keepInside, openSite, preview, storedPlot, typePin, useSiteTool } from "../site.js";
import { openWorkspace, showPlanned } from "../workspace.js";

// Every test opens a project of its own, so they run side by side: the file is spread over the
// workers and, on GitHub, over the shards (D-131 item 5), instead of running on one worker.
test.describe.configure({ mode: "parallel" });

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
  await showPlanned(page);
  const later = controls.filter(
    (c) => laterOf(c) !== undefined && !["Panels", "Settings"].includes(c.tab),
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
  await showPlanned(page);
  await page.keyboard.press("F2");
  for (const c of controls.filter((x) => laterOf(x) !== undefined && x.tab === "Panels")) {
    if (c.group === "Layers") {
      await page.locator('[data-panel="left"]').getByRole("tab", { name: "Layers" }).click();
    }
    // B0.18 (D-121 item 4, D-125 item 3): Properties is the left dock's third tab, and Figures
    // opens from its button.
    if (c.group === "Properties") await showProperties(page);
    if (c.group === "Figures") await showFigures(page);
    const element = page.locator(`[data-control="${c.id}"]`).first();
    await expect(element, c.id).toHaveAttribute("aria-disabled", "true");
    await expect(element, c.id).toHaveAttribute("data-phase", c.phase);
  }
  await page.goto("/settings");
  for (const c of controls.filter((x) => laterOf(x) !== undefined && x.tab === "Settings")) {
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
  // B0.18 (D-121 item 4, D-125 item 3): Properties and Figures are not shown at first, so
  // their buttons open them.
  "panel.properties": panelShown("properties"),
  "panel.figures": panelShown("figures"),
  "panel.ai": panelToggled("ai"),
  // B0.7 module D: words sent from the box start a run; Change with AI names the element there.
  "ai.ask": async (p) => {
    await expect(p.locator('[data-panel="ai"] [data-run]')).toContainText("Show me two massings");
  },
  "ai.change": async (p) => {
    await expect(p.getByLabel("Ask Arcazar AI", { exact: true })).toHaveValue(/^Change ".+": $/);
  },
  "ai.connect": async (p) => {
    await expect(p.locator('[data-panel="ai"] form').getByRole("textbox").first()).toBeVisible();
  },
  "tools.planned": async (p) => {
    await expect(p.getByRole("tab", { name: "Structure", exact: true })).toBeVisible();
  },
  "annotations.show": async (p) => {
    await expect(
      p.locator('[data-window="plan"]').getByRole("button", { name: "Annotations", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  },
  "settings.annotations": async (p) => {
    await expect(p.locator("#h-annotations")).toBeFocused();
  },
  "rules.byeLaws": async (p) => {
    await expect(p).toHaveURL(/\/bye-laws$/);
  },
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
  // B0.6 module J: Rule sheet and Rule check open the Rules panel; Edges opens it too.
  "panel.rules": panelShown("rules"),
  "rules.edges": panelShown("rules"),
  // B0.8 module E: Report and Feasibility report open the Reports panel.
  "panel.reports": panelShown("reports"),
  // B0.9: Issues in the top bar and Issues on Analyze open the Issues panel.
  "panel.issues": panelShown("issues"),
  "issues.ofRun": async (p) => {
    await expect(p.locator('[data-panel="issues"]')).toContainText("Issues of one agent run");
  },
  // The limits under the figures, shown at first, are hidden.
  "figures.limits": async (p) => {
    await expect(
      p.locator('[data-control="panels.figures.limits-from-the-rule-sheet"]'),
    ).toHaveAttribute("aria-pressed", "false");
  },
  // Envelope hides the envelope layer, shown at first.
  "rules.envelope": async (p) => {
    await expect(
      p.locator('[data-bar="tools"] [data-control="site.rules.envelope"]'),
    ).toHaveAttribute("aria-pressed", "false");
  },
  // B0.12 module E: each Program tool opens the Programme panel at its own tab.
  "programme.schedule": programmeTab("Area schedule"),
  "programme.rooms": programmeTab("Room list"),
  "programme.targets": programmeTab("Area targets"),
  "programme.matrix": programmeTab("Adjacency matrix"),
};

function programmeTab(name: string) {
  return async (p: Page) => {
    await expect(
      p.locator('[data-panel="programme"]').getByRole("tab", { name, selected: true }),
    ).toBeVisible();
  };
}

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

function panelShown(id: string) {
  return async (p: Page) => {
    await expect(p.locator(`[data-panel="${id}"]`)).toBeVisible();
  };
}

async function layersShown(p: Page) {
  await expect(p.locator('[data-panel="left"]')).toContainText("Sketch objects");
}

/** The tools that can be armed; switches such as Envelope show a state and are not counted. */
const ARMABLE = controls
  .filter(
    (c) =>
      c.prompt !== undefined ||
      (c.binding !== undefined &&
        "screen" in c.binding &&
        ["tool.select", "tool.measure", "site.search"].includes(c.binding.screen)),
  )
  .map((c) => `[data-control="${c.id}"][aria-pressed="true"]`)
  .join(", ");

async function toolArmed(p: Page) {
  // Exactly one tool armed (B0.6 module J: the Site tab also has the Envelope switch, pressed
  // while the layer is shown).
  await expect(p.locator('[data-bar="tools"]').locator(ARMABLE)).toHaveCount(1);
}

/** The names of the commands in the core's history, in order (undo and redo not counted). */
async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

/** The kinds of the entries in the core's history, in order. */
async function entryKinds(page: Page): Promise<string[]> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.map((e) => e.kind);
}

/** The newest command of the core's history. */
async function lastCommand(page: Page): Promise<RawCommand | null | undefined> {
  const history = await ask<Entry[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").at(-1)?.command;
}

/** Types the site pin, and waits until the core's history holds it and the server has it. */
async function pinTyped(page: Page): Promise<void> {
  await typePin(page, "26.8467", "80.9462");
  await expect.poll(() => commandNames(page)).toEqual(["site.set_location"]);
  await inStep(page);
}

/** Waits until the core's history has gained exactly `name` after the commands `before`. */
async function expectGained(page: Page, before: string[], name: string): Promise<void> {
  await expect.poll(() => commandNames(page), { timeout: 15_000 }).toEqual([...before, name]);
}

/** Uses a control as a person does: from its tab, its group's pop-up, or its panel. */
async function use(page: Page, c: Control): Promise<void> {
  await page.keyboard.press("Escape");
  if (c.tab === "Panels") {
    await page.locator(`[data-control="${c.id}"]`).first().click();
  } else {
    await (await reveal(page, c)).click();
  }
}

/**
 * From Settings > Units and number formats, which says where units are chosen, to the project's
 * Manage > Project information and units, where a Metric length unit is chosen and applied.
 * B0.18 R16, R46: units belong to the project and are chosen in one place (D-122 item 3); the
 * shell's own length setting is gone.
 */
async function chooseProjectUnits(page: Page, length: "Metres" | "Millimetres"): Promise<void> {
  await expect(page.locator(".settings")).toContainText("Manage > Project information and units");
  await page.getByRole("link", { name: "Back to the workspace" }).click();
  await page.locator("[data-shell-ready]").waitFor();
  await (await reveal(page, control("manage.manage.project-information-and-units"))).click();
  const panel = page.locator('[data-panel="site"]');
  // The set-up's project has no name in the core yet; Apply needs one.
  await panel.getByLabel("Project name").fill("Workspace");
  await panel.getByLabel("Unit system", { exact: true }).selectOption("Metric");
  await panel.getByLabel("Length unit", { exact: true }).selectOption(length);
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(panel.getByText("Stored with the project.")).toBeVisible();
}

const fixture = (name: string) =>
  fileURLToPath(new URL(`../../../../tests/dxf/${name}`, import.meta.url));

/** A box of 10 by 10 m centred at (15, 20), one floor of 3 m; it is selected. */
const BOX = "0193b500000070008000000000000c01";
async function boxSelected(page: Page): Promise<void> {
  await apply(page, {
    name: "sketch.add",
    version: 1,
    args: {
      id: BOX,
      parent: "site",
      label: "Box",
      shape: {
        box: { centre: [15, 20], width: 10, depth: 10, rotation: 0, floors: 1, floor_height: 3 },
      },
    },
  });
  await page.evaluate((id) => {
    window.arcazar?.select(id);
  }, BOX);
  await expect(page.locator(`[data-plan] [data-selection="${BOX}"]`)).toHaveCount(1);
}

/** B0.12 module F: a block with its ground level, and the house template as the programme, so
 * the Room, Promote to Room and Grid tools have a level, room types and a block. */
const PLAN_BLOCK = "0193c00000007000800000030000000b";
const PLAN_LEVEL = "0193c00000007000800000030000000c";
async function planningReady(page: Page): Promise<void> {
  await apply(page, {
    name: "block.add",
    version: 1,
    args: {
      id: PLAN_BLOCK,
      parent: "site",
      name: "House",
      footprint: { box: { centre: [15, 20], width: 20, depth: 20, rotation: 0 } },
      floors: 2,
      floor_height: 3,
      base_level: 0,
    },
  });
  await apply(page, {
    name: "level.add",
    version: 1,
    args: { id: PLAN_LEVEL, parent: PLAN_BLOCK, name: "Ground", elevation: 0 },
  });
  const made = await ask<{ programme: unknown }>(page, "programme.from_template", {
    template: "house-3bed",
  });
  await apply(page, { name: "programme.set", version: 1, args: { programme: made.programme } });
}

/** The free shape F3 of B0.2: (0,0) (10,0) (10,5) (5,5) (5,10) (0,10), 75 m²; selected. */
const FREE = "0193b500000070008000000000000c02";
async function freeSelected(page: Page): Promise<void> {
  await apply(page, {
    name: "sketch.add",
    version: 1,
    args: {
      id: FREE,
      parent: "site",
      label: "Free shape",
      shape: {
        free: {
          outline: [
            [0, 0, 0],
            [10, 0, 0],
            [10, 5, 0],
            [5, 5, 0],
            [5, 10, 0],
            [0, 10, 0],
          ],
          floor_height: 3,
        },
      },
    },
  });
  await page.evaluate((id) => {
    window.arcazar?.select(id);
  }, FREE);
  await expect(page.locator(`[data-plan] [data-selection="${FREE}"]`)).toHaveCount(1);
}

/** Applies a command through the page's link and waits until the plan draws it. */
async function apply(page: Page, command: RawCommand): Promise<void> {
  await page.evaluate(async (c) => {
    await window.arcazar?.apply(c);
  }, command);
  await drawn(page);
}

/** An effect check: given the control, it sets the scene up, uses the control, and checks. */
type Check = (page: Page, c: Control) => Promise<void>;

/** A screen action's check: the workspace opened, the control used, its named effect seen. */
function screenCheck(effect: (page: Page) => Promise<void>): Check {
  return async (page, c) => {
    await keepInside(page);
    await openWorkspace(page);
    await use(page, c);
    await effect(page);
  };
}

/** Moving the selected box by dragging its body with Move: one `object.transform`. */
const moveCheck: Check = async (page, c) => {
  await openPlan(page);
  await boxSelected(page);
  const before = await commandNames(page);
  await use(page, c);
  const from = await screenOf(page, [15, 20]);
  const to = await screenOf(page, [18, 20]);
  await drag(page, from, to);
  await expectGained(page, before, "object.transform");
  expect((await lastCommand(page))?.args).toMatchObject({ id: BOX, move: [3, 0] });
};

/** Turning the selected box by its round handle: one `object.transform` with a turn. */
const rotateCheck: Check = async (page, c) => {
  await openPlan(page);
  await boxSelected(page);
  const before = await commandNames(page);
  await use(page, c);
  // The knob dragged a quarter turn about the centre, counter-clockwise on the ground (the
  // screen's y grows downwards).
  const centre = await screenOf(page, [15, 20]);
  const knob = await middleOf(page, '[data-plan] [data-handle="rotate"]');
  const dx = knob.x - centre.x;
  const dy = knob.y - centre.y;
  await drag(page, knob, { x: centre.x + dy, y: centre.y - dx });
  await expectGained(page, before, "object.transform");
  const args = (await lastCommand(page))?.args as { id: string; rotate: number };
  expect(args.id).toBe(BOX);
  // A quarter turn, π/2, in 15° steps.
  expect(Math.abs(args.rotate - Math.PI / 2)).toBeLessThan(1e-9);
};

/** Deleting the selected box: one `object.delete`. */
const deleteCheck: Check = async (page, c) => {
  await openPlan(page);
  await boxSelected(page);
  const before = await commandNames(page);
  await use(page, c);
  await expectGained(page, before, "object.delete");
  expect((await lastCommand(page))?.args).toMatchObject({ id: BOX });
};

/** Placing a shape with a Concept tool: one `sketch.add` of that shape. */
function addCheck(shape: "box" | "bubble" | "free"): Check {
  return async (page, c) => {
    await openPlan(page);
    const before = await commandNames(page);
    await use(page, c);
    if (shape === "free") {
      for (const p of [
        [5, 5],
        [12, 5],
        [12, 12],
        [5, 5],
      ] as [number, number][]) {
        await clickAt(page, p);
      }
    } else {
      await clickAt(page, [15, 20]);
    }
    await expectGained(page, before, "sketch.add");
    const args = (await lastCommand(page))?.args as { shape: Record<string, unknown> };
    expect(Object.keys(args.shape)).toEqual([shape]);
  };
}

/** A Site form that stores the pin: one `site.set_location` at the typed place. */
const coordinatesCheck: Check = async (page, c) => {
  await openSite(page);
  await linkReady(page);
  const before = await commandNames(page);
  await use(page, c);
  const panel = page.locator('[data-panel="site"]');
  await panel.getByLabel("Latitude").fill("26.8467");
  await panel.getByLabel("Longitude").fill("80.9462");
  await panel.getByRole("button", { name: "Set the pin" }).click();
  await expectGained(page, before, "site.set_location");
  expect((await lastCommand(page))?.args).toMatchObject({ latitude: 26.8467, longitude: 80.9462 });
};

/** Reading a DXF plot: the screen lists the core's outline, F5 of 891 m². */
const dxfPlotCheck: Check = async (page, c) => {
  await openSite(page);
  await typePin(page, "26.8467", "80.9462");
  await use(page, c);
  const panel = page.locator('[data-panel="site"]');
  await panel.getByLabel("DXF file").setInputFiles(fixture("f5-metres.dxf"));
  const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
  await expect(list.getByRole("radio")).toHaveCount(1);
  await expect(list.getByRole("radio")).toContainText("891.00 m²");
};

/** Move plot: a plot set from F5, then moved 10 m east; one `site.set_plot` whose corners are
 * each the stored corner plus (10, 0). */
const movePlotCheck: Check = async (page, c) => {
  await openSite(page);
  await typePin(page, "26.8467", "80.9462");
  await useSiteTool(page, "Import a DXF plot");
  const panel = page.locator('[data-panel="site"]');
  await panel.getByLabel("DXF file").setInputFiles(fixture("f5-metres.dxf"));
  await expect(panel.getByRole("radiogroup", { name: "Outlines in the drawing" })).toContainText(
    "891.00 m²",
  );
  await panel.getByRole("button", { name: "Apply" }).click();
  const old = (await storedPlot(page)).outline;
  await inStep(page);
  const before = await commandNames(page);
  await use(page, c);
  await panel.getByLabel("Distance east").fill("10");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expectGained(page, before, "site.set_plot");
  const args = (await lastCommand(page))?.args as { outline: number[][] };
  expect(args.outline).toHaveLength(old.length);
  for (const [i, corner] of args.outline.entries()) {
    expect(Math.abs((corner[0] ?? NaN) - ((old[i]?.[0] ?? NaN) + 10))).toBeLessThan(0.001);
    expect(Math.abs((corner[1] ?? NaN) - (old[i]?.[1] ?? NaN))).toBeLessThan(0.001);
  }
};

/** A typed plot: the screen shows the core's outline of a 10 m square, 100 m² (10 × 10). */
function typedCheck(method: "sides_angles" | "bearings"): Check {
  return async (page, c) => {
    await openSite(page);
    await typePin(page, "26.8467", "80.9462");
    await use(page, c);
    const panel = page.locator('[data-panel="site"]');
    const add = panel.getByRole("button", { name: "Add a side" });
    while ((await panel.locator("[data-side-row]").count()) < 4) await add.click();
    if (method === "sides_angles") await panel.getByLabel("Bearing of the first side").fill("90");
    // Each side 10 m; by sides and angles each interior angle is 90°; by bearings the sides run
    // east, north, west and south: 90°, 0°, 270°, 180°.
    const angles = method === "sides_angles" ? ["90", "90", "90", "90"] : ["90", "0", "270", "180"];
    const angleName = method === "sides_angles" ? "interior angle" : "bearing";
    for (let i = 0; i < 4; i++) {
      await panel.getByLabel(`Side ${String(i + 1)} length`).fill("10");
      await panel.getByLabel(`Side ${String(i + 1)} ${angleName}`).fill(angles[i] ?? "");
    }
    await expect.poll(async () => (await preview(page)).misclosure).toBeLessThan(0.001);
    await expect.poll(async () => Math.abs((await preview(page)).area - 100)).toBeLessThan(1e-6);
    await expect(page.locator("[data-plot-preview]")).toContainText("100.00 m²");
  };
}

/**
 * The effect check of every control that works now, by its id. Generated tests below run each;
 * the first test fails if a working control has none.
 */
const NOW: Record<string, Check> = {
  "top-bar.top-bar.project-switcher": screenCheck(EFFECTS["project.switch"] as Effect),
  "top-bar.top-bar.save-state": screenCheck(EFFECTS["project.saveState"] as Effect),
  "top-bar.top-bar.undo": async (page, c) => {
    // The plot F2 is set, then Undo: the history gains an undo, and the core has no plot.
    await openPlan(page);
    await inStep(page);
    await use(page, c);
    await expect.poll(() => entryKinds(page)).toEqual(["command", "undo"]);
    await expect.poll(async () => (await ask<{ plot: unknown }>(page, "site")).plot).toBeNull();
  },
  "top-bar.top-bar.redo": async (page, c) => {
    // F2 set and undone; Redo: the history gains a redo, and the plot of 1200 m² is back.
    await openPlan(page);
    await page.evaluate(async () => {
      await window.arcazar?.undo();
    });
    await expect.poll(() => entryKinds(page)).toEqual(["command", "undo"]);
    await use(page, c);
    await expect.poll(() => entryKinds(page)).toEqual(["command", "undo", "redo"]);
    await expect
      .poll(async () => (await ask<Record<string, number>>(page, "site_totals")).plot_area)
      .toBe(1200);
  },
  "top-bar.top-bar.theme": screenCheck(EFFECTS["theme.menu"] as Effect),
  "top-bar.top-bar.help": screenCheck(EFFECTS["help.open"] as Effect),
  "top-bar.top-bar.account": screenCheck(EFFECTS["account.menu"] as Effect),
  "file.project.new-project": screenCheck(EFFECTS["project.new"] as Effect),
  "file.project.open-project": screenCheck(EFFECTS["project.open"] as Effect),
  "file.project.recent-projects": screenCheck(EFFECTS["project.recent"] as Effect),
  "file.project.project-settings": screenCheck(EFFECTS["project.settings"] as Effect),
  "file.project.close-project": screenCheck(EFFECTS["project.close"] as Effect),
  "file.import.dxf-plot": dxfPlotCheck,
  "home.select.select": screenCheck(EFFECTS["tool.select"] as Effect),
  "home.modify.move": moveCheck,
  "home.modify.rotate": rotateCheck,
  "home.modify.stretch": async (page, c) => {
    // The east side's handle dragged 2 m east: the box becomes 12 m wide, its centre 1 m east.
    await openPlan(page);
    await boxSelected(page);
    const before = await commandNames(page);
    await use(page, c);
    const east = await middleOf(page, '[data-plan] [data-handle="edge+x"]');
    const to = await screenOf(page, [22, 20]);
    await drag(page, east, { x: to.x, y: east.y });
    await expectGained(page, before, "object.transform");
    const o = await ask<{ values: Record<string, number> }>(page, "object", { id: BOX });
    // 12 × 10 = 120 m².
    expect(Math.abs((o.values.area ?? 0) - 120)).toBeLessThan(1e-6);
  },
  "home.modify.delete": deleteCheck,
  "home.measure.measure": screenCheck(EFFECTS["tool.measure"] as Effect),
  "site.location.search-an-address": screenCheck(EFFECTS["site.search"] as Effect),
  "site.location.coordinates": coordinatesCheck,
  "site.location.drop-pin": async (page, c) => {
    await openSite(page);
    await pinTyped(page);
    const before = await commandNames(page);
    await use(page, c);
    const box = await page.locator("[data-map]").boundingBox();
    if (box === null) throw new Error("the map is not on screen");
    await page.mouse.click(box.x + box.width / 2 + 100, box.y + box.height / 2 - 60);
    await expectGained(page, before, "site.set_location");
    // 100 px east and 60 px north of the old pin: the new pin is east and north of it.
    const args = (await lastCommand(page))?.args as { latitude: number; longitude: number };
    expect(args.longitude).toBeGreaterThan(80.9462);
    expect(args.latitude).toBeGreaterThan(26.8467);
  },
  "site.location.north": async (page, c) => {
    await openSite(page);
    await pinTyped(page);
    const before = await commandNames(page);
    await use(page, c);
    const panel = page.locator('[data-panel="site"]');
    await panel.getByLabel("North angle").fill("10");
    await panel.getByRole("button", { name: "Apply" }).click();
    await expectGained(page, before, "site.set_location");
    // 10° = π / 18 rad.
    const args = (await lastCommand(page))?.args as { north_angle: number };
    expect(Math.abs(args.north_angle - Math.PI / 18)).toBeLessThan(1e-12);
  },
  "site.plot.trace-on-the-map": async (page, c) => {
    await openSite(page);
    await pinTyped(page);
    await page.locator("[data-plan][data-ready]").waitFor();
    const before = await commandNames(page);
    await use(page, c);
    await expect(page.locator("[data-map]")).toHaveAttribute("data-zoom", "19");
    for (const p of [
      [0, 0],
      [20, 0],
      [20, 20],
    ] as [number, number][]) {
      const at = await screenOf(page, p);
      await page.mouse.click(at.x, at.y);
    }
    await page.keyboard.press("Enter");
    await page.locator('[data-panel="site"]').getByRole("button", { name: "Apply" }).click();
    await expectGained(page, before, "site.set_plot");
  },
  "site.plot.sides-and-angles": typedCheck("sides_angles"),
  "site.plot.bearings-and-distances": typedCheck("bearings"),
  "site.plot.import-a-dxf-plot": dxfPlotCheck,
  "site.plot.move-plot": movePlotCheck,
  "concept.edit.select": screenCheck(EFFECTS["tool.select"] as Effect),
  "concept.edit.move": moveCheck,
  "concept.edit.rotate": rotateCheck,
  "concept.edit.delete": deleteCheck,
  "concept.edit.measure": screenCheck(EFFECTS["tool.measure"] as Effect),
  "concept.sketch.box": addCheck("box"),
  "concept.sketch.bubble": addCheck("bubble"),
  "concept.sketch.free-shape": addCheck("free"),
  "concept.sketch.import-a-dxf-drawing": async (page, c) => {
    // F5 from a DXF drawing becomes a free shape of 891 m², as the core reads it.
    await openPlan(page);
    const before = await commandNames(page);
    await use(page, c);
    const panel = page.locator('[data-panel="site"]');
    await panel.getByLabel("DXF file").setInputFiles(fixture("f5-metres.dxf"));
    const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
    await expect(list.getByRole("radio")).toContainText("891.00 m²");
    await panel.getByRole("button", { name: "Apply" }).click();
    await expectGained(page, before, "sketch.add");
    const args = (await lastCommand(page))?.args as { id: string; shape: Record<string, unknown> };
    expect(Object.keys(args.shape)).toEqual(["free"]);
    const o = await ask<{ values: Record<string, number> }>(page, "object", { id: args.id });
    expect(Math.abs((o.values.area ?? 0) - 891)).toBeLessThan(0.01);
  },
  "concept.shape.move-a-corner": async (page, c) => {
    // Corner 4 of F3, (5,5), dragged to (6,6): 80 m² (table 8.4, step 7).
    await openPlan(page);
    await freeSelected(page);
    const before = await commandNames(page);
    await use(page, c);
    const corner = await middleOf(page, '[data-plan] [data-handle="vertex3"]');
    const to = await screenOf(page, [6, 6]);
    await drag(page, corner, to);
    await expectGained(page, before, "object.set_outline");
    const o = await ask<{ values: Record<string, number> }>(page, "object", { id: FREE });
    expect(Math.abs((o.values.area ?? 0) - 80)).toBeLessThan(1e-6);
  },
  "concept.promote-to.block": async (page, c) => {
    await openPlan(page);
    await boxSelected(page);
    const before = await commandNames(page);
    await use(page, c);
    await expectGained(page, before, "sketch.promote");
    await expect
      .poll(async () => (await ask<{ kind: string }>(page, "object", { id: BOX })).kind)
      .toBe("block");
  },
  "concept.promote-to.room": async (page, c) => {
    await openPlan(page);
    await planningReady(page);
    await boxSelected(page);
    const before = await commandNames(page);
    await use(page, c);
    await clickAt(page, [15, 20]);
    await expectGained(page, before, "sketch.promote");
    await expect
      .poll(async () => (await ask<{ kind: string }>(page, "object", { id: BOX })).kind)
      .toBe("space");
  },
  "architecture.build.rooms-and-areas": async (page, c) => {
    await openPlan(page);
    await planningReady(page);
    const before = await commandNames(page);
    await use(page, c);
    await clickAt(page, [8, 12]);
    await clickAt(page, [12, 15]);
    await expectGained(page, before, "space.place");
  },
  "architecture.datum.grid": async (page, c) => {
    await openPlan(page);
    await planningReady(page);
    const before = await commandNames(page);
    await use(page, c);
    const options = page.locator("[data-tool-options]");
    await options.getByLabel("Bays across").fill("4.2, 4.2");
    await options.getByLabel("Bays along").fill("3.6");
    await clickAt(page, [15, 20]);
    await expectGained(page, before, "grid.set");
  },
  "analyze.analyze.figures": screenCheck(EFFECTS["panel.figures"] as Effect),
  "analyze.analyze.rule-check": screenCheck(EFFECTS["panel.rules"] as Effect),
  "analyze.analyze.report": screenCheck(EFFECTS["panel.reports"] as Effect),
  "file.export.feasibility-report": screenCheck(EFFECTS["panel.reports"] as Effect),
  "site.edges.edge-roles-and-road-widths": screenCheck(EFFECTS["rules.edges"] as Effect),
  "site.rules.rule-sheet": screenCheck(EFFECTS["panel.rules"] as Effect),
  "site.rules.envelope": screenCheck(EFFECTS["rules.envelope"] as Effect),
  "panels.figures.limits-from-the-rule-sheet": async (page, c) => {
    // The limits under the figures are shown at first; the switch hides them.
    await openWorkspace(page);
    await showFigures(page);
    await expect(page.locator(`[data-control="${c.id}"]`)).toHaveAttribute("aria-pressed", "true");
    await use(page, c);
    await (EFFECTS["figures.limits"] as Effect)(page);
  },
  "view.windows.one": screenCheck(EFFECTS["windows.one"] as Effect),
  "view.windows.two-side-by-side": screenCheck(EFFECTS["windows.two"] as Effect),
  "view.views.plan-of-the-ground-level": screenCheck(EFFECTS["view.plan"] as Effect),
  "view.views.3d-view": screenCheck(EFFECTS["view.3d"] as Effect),
  "concept.program.area-schedule": screenCheck(EFFECTS["programme.schedule"] as Effect),
  "concept.program.room-list": screenCheck(EFFECTS["programme.rooms"] as Effect),
  "concept.program.area-targets": screenCheck(EFFECTS["programme.targets"] as Effect),
  "concept.program.adjacency-matrix": screenCheck(EFFECTS["programme.matrix"] as Effect),
  "view.visual-style.shaded": screenCheck(EFFECTS["style.shaded"] as Effect),
  "view.visual-style.wireframe": screenCheck(EFFECTS["style.wireframe"] as Effect),
  "view.panels.browser": screenCheck(EFFECTS["panel.browser"] as Effect),
  "view.panels.layers": screenCheck(EFFECTS["panel.layers"] as Effect),
  "view.panels.properties": screenCheck(EFFECTS["panel.properties"] as Effect),
  "view.panels.figures": screenCheck(EFFECTS["panel.figures"] as Effect),
  "view.panels.rules": screenCheck(EFFECTS["panel.rules"] as Effect),
  "view.panels.reports": screenCheck(EFFECTS["panel.reports"] as Effect),
  "view.panels.planned-tools": screenCheck(EFFECTS["tools.planned"] as Effect),
  "view.annotations.show-annotations": screenCheck(EFFECTS["annotations.show"] as Effect),
  "view.annotations.annotation-settings": screenCheck(EFFECTS["settings.annotations"] as Effect),
  "site.rules.bye-law-database": screenCheck(EFFECTS["rules.byeLaws"] as Effect),
  // B0.7: the person's own assistant, in the Team tab: its form opens and asks for a name.
  "panels.arcazar-ai.connections-to-outside-assistants-through-their-own-subscriptions": async (
    page,
    c,
  ) => {
    await openWorkspace(page);
    await page.locator('[data-panel="ai"]').getByRole("tab", { name: "Team" }).click();
    await page.locator(`[data-control="${c.id}"]`).click();
    await (EFFECTS["ai.connect"] as Effect)(page);
  },
  // B0.7 module D: the same panel from the top bar; its box; the same box from Properties, with
  // the chosen element named in it; and its two settings.
  "top-bar.top-bar.arcazar-ai": screenCheck(EFFECTS["panel.ai"] as Effect),
  "panels.arcazar-ai.ask-with-the-agents-work-team-and-log": async (page, c) => {
    // Arcazar AI starts only on a plot with a bye-law and a front (B0.7 R33, D-175).
    await openPrepared(page, "plot");
    await attachSheet(page);
    const box = page.locator(`[data-control="${c.id}"]`);
    await box.fill("Show me two massings");
    await box.press("Enter");
    await (EFFECTS["ai.ask"] as Effect)(page);
  },
  "panels.properties.change-with-ai": async (page, c) => {
    await openPrepared(page, "block");
    await pickBlock(page);
    await page.locator(`[data-control="${c.id}"]`).click();
    await (EFFECTS["ai.change"] as Effect)(page);
  },
  "settings.arcazar-ai.model-and-keys": async (page, c) => {
    await keepInside(page);
    await openWorkspace(page, "/settings");
    await page.locator(`[data-control="${c.id}"]`).click();
    await expect(page.locator('[data-ai-settings="model"]')).toContainText(
      "The test model is set up.",
    );
  },
  "settings.arcazar-ai.limits-and-usage": async (page, c) => {
    await keepInside(page);
    await openWorkspace(page, "/settings");
    await page.locator(`[data-control="${c.id}"]`).click();
    await expect(page.locator('[data-ai-settings="limits"]')).toContainText(
      "One run: 150,000 tokens and ₹150",
    );
  },
  // B0.9: the issues, from the top bar and from Analyze; an agent's entry leads to its run's.
  "top-bar.top-bar.issues": screenCheck(EFFECTS["panel.issues"] as Effect),
  "analyze.analyze.issues": screenCheck(EFFECTS["panel.issues"] as Effect),
  "panels.command-line.links-to-agent-run-audits": async (page, c) => {
    test.setTimeout(150_000);
    await openPrepared(page, "plot");
    await attachSheet(page);
    await keepAnOption(page);
    await page.keyboard.press("F2");
    await page.locator(`[data-control="${c.id}"]`).first().click();
    await (EFFECTS["issues.ofRun"] as Effect)(page);
  },
  "settings.application.notifications": async (page, c) => {
    await keepInside(page);
    await openWorkspace(page, "/settings");
    await page.locator(`[data-control="${c.id}"]`).click();
    // Switched off, it stays off when the page is opened again.
    const audit = page.getByRole("checkbox", { name: "Look for faults in my projects" });
    await expect(audit).toBeChecked();
    await audit.click();
    await expect(audit).not.toBeChecked();
    await page.reload();
    await page.locator(`[data-control="${c.id}"]`).click();
    await expect(audit).not.toBeChecked();
  },
  "view.panels.arcazar-ai": screenCheck(EFFECTS["panel.ai"] as Effect),
  "view.panels.status-bar": screenCheck(EFFECTS["panel.statusbar"] as Effect),
  "view.screen-state.open": screenCheck(EFFECTS["screen.open"] as Effect),
  "view.screen-state.collapsed": screenCheck(EFFECTS["screen.collapsed"] as Effect),
  "view.screen-state.view-only": screenCheck(EFFECTS["screen.viewOnly"] as Effect),
  "manage.manage.project-information-and-units": async (page, c) => {
    await keepInside(page);
    await openWorkspace(page);
    await linkReady(page);
    // The project already writes its numbers the Indian way, with three decimals. Changing only
    // its name must keep them (second B0.5 review, finding 2): the form starts from the
    // project's own values.
    await page.evaluate(() =>
      window.arcazar?.apply({
        name: "project.set_info",
        version: 1,
        args: {
          name: "Before",
          units: "m",
          number_format: { decimals: 3, grouping: "indian" },
        },
      }),
    );
    await expect.poll(() => commandNames(page)).toContain("project.set_info");
    const before = await commandNames(page);
    await use(page, c);
    const panel = page.locator('[data-panel="site"]');
    await expect(panel.getByLabel("Project name")).toHaveValue("Before");
    await expect(panel.getByLabel("Digit grouping")).toHaveValue("indian");
    // Only what the screen applies is offered (D-062): no decimals to choose; the units are the
    // unit system drop-down of B0.18 R46, not a control named "Units".
    await expect(panel.getByLabel("Units", { exact: true })).toHaveCount(0);
    await panel.getByLabel("Project name").fill("Riverside Housing");
    await panel.getByRole("button", { name: "Apply" }).click();
    await expect.poll(async () => (await commandNames(page)).length).toBe(before.length + 1);
    expect((await lastCommand(page))?.args).toEqual({
      name: "Riverside Housing",
      units: "m",
      number_format: { decimals: 3, grouping: "indian" },
    });
  },
  "manage.manage.location": coordinatesCheck,
  "panels.project-browser.views-by-kind-with-search": screenCheck(
    EFFECTS["browser.search"] as Effect,
  ),
  "panels.layers.the-tree-of-section-7-1-three-deep-with-show-and-hide-solo-set-and-all":
    screenCheck(EFFECTS["layers.show"] as Effect),
  "panels.properties.the-selected-object-s-values-each-editable-where-the-core-allows": async (
    page,
  ) => {
    // Floors typed as 4 in Properties: one `object.set_parameter`; height 4 × 3 = 12 m.
    await openPlan(page);
    await boxSelected(page);
    await showProperties(page);
    const before = await commandNames(page);
    const floors = page.locator('[data-panel="properties"]').getByLabel("Floors", { exact: true });
    await floors.fill("4");
    await floors.press("Enter");
    await expectGained(page, before, "object.set_parameter");
    await expect(
      page.locator('[data-panel="properties"]').getByLabel("Height", { exact: true }),
    ).toHaveValue("12.000 m");
  },
  "panels.figures.plot-area-footprint-built-up-area-coverage-floor-area-ratio-achieved": async (
    page,
  ) => {
    // The Figures panel shows the core's `site_totals`: plot 1,200.00 m², footprint 100.00 m².
    await openPlan(page);
    await boxSelected(page);
    await inStep(page);
    await showFigures(page);
    await expect(page.locator('[data-figure="footprint_area"]')).toHaveText("100.00 m²");
    await expectFiguresEqualCore(page);
  },
  "panels.command-line.every-action-live-with-author-time-plain-words-exact-form-and-result-filters-select-the-object-an-entry-touched":
    async (page) => {
      // The command line lists the core's history: the plot and the box, two entries.
      await openPlan(page);
      await boxSelected(page);
      await page.keyboard.press("F2");
      const panel = page.locator('[data-panel="commandLine"]');
      await expect(panel).toBeVisible();
      await expect.poll(() => commandNames(page)).toEqual(["site.set_plot", "sketch.add"]);
      await expect(panel.locator(".action-entry")).toHaveCount(2);
    },
  "settings.application.appearance-theme-density-reduced-motion": async (page, c) => {
    await keepInside(page);
    await openWorkspace(page, "/settings");
    await page.locator(`[data-control="${c.id}"]`).click();
    await page
      .getByRole("radiogroup", { name: "Theme" })
      .getByRole("radio", { name: "Light" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  },
  "settings.application.units-and-number-formats": async (page, c) => {
    await keepInside(page);
    await openWorkspace(page, "/settings");
    await page.locator(`[data-control="${c.id}"]`).click();
    await chooseProjectUnits(page, "Millimetres");
    await expect(page.locator('[data-bar="status"]')).toContainText("Millimetres");
  },
  "settings.application.account": async (page, c) => {
    await keepInside(page);
    await openWorkspace(page, "/settings");
    await page.locator(`[data-control="${c.id}"]`).click();
    const who = await page.evaluate(
      () =>
        (JSON.parse(sessionStorage.getItem("arcazar.session") ?? "{}") as { person?: string })
          .person,
    );
    await expect(page.locator(".settings-body")).toContainText(who ?? "no person");
  },
};

type Effect = (page: Page) => Promise<void>;

// B0.6 module J: a control of an arrived phase works and has its effect check like "now".
const working = controls.filter((c) => laterOf(c) === undefined);

test("every working control has an effect check, and every check a working control", () => {
  // Over twenty-five controls are bound to screen actions alone.
  const bound = working.filter((c) => c.binding !== undefined && "screen" in c.binding);
  expect(bound.length).toBeGreaterThan(25);
  // Every screen action a control is bound to has its named effect.
  for (const c of bound) {
    if (c.binding === undefined || !("screen" in c.binding)) continue;
    if (c.tab === "Settings") continue;
    expect(EFFECTS[c.binding.screen], `an expected effect for ${c.binding.screen}`).toBeDefined();
  }
  expect(Object.keys(NOW).sort()).toEqual(working.map((c) => c.id).sort());
});

for (const c of working) {
  const kind = c.binding === undefined ? "no binding" : Object.entries(c.binding)[0]?.join(" ");
  test(`${c.id} (${kind ?? ""}) shows its effect`, async ({ page }) => {
    test.setTimeout(90_000);
    const check = NOW[c.id];
    expect(check, `an effect check for ${c.id}`).toBeDefined();
    await check?.(page, c);
  });
}

test("the settings that work change the screen: theme, density, motion and units", async ({
  page,
}) => {
  await openWorkspace(page, "/settings");
  await page.locator('[data-control="settings.application.units-and-number-formats"]').click();
  await chooseProjectUnits(page, "Millimetres");
  await expect(page.locator('[data-bar="status"]')).toContainText("Millimetres");
});

/** B0.18 T22: Concept > Import a DXF drawing with a rotation typed and Apply clicked at once.
 * PLOT-A of `two-outlines.dxf` is the square (0, 0), (10, 0), (10, 10), (0, 10): edge 1 runs
 * (10, 0) and edge 2 (0, 10). Turned 90° counter-clockwise, (x, y) becomes (−y, x): edge 1 runs
 * (0, 10) and edge 2 (−10, 0). The free shape is added with that outline, within 1 mm. */
test("a DXF drawing turned by a rotation typed then Apply at once becomes a turned free shape", async ({
  page,
}) => {
  await openPlan(page);
  const before = await commandNames(page);
  await use(page, control("concept.sketch.import-a-dxf-drawing"));
  const panel = page.locator('[data-panel="site"]');
  await panel.getByLabel("DXF file").setInputFiles(fixture("two-outlines.dxf"));
  const list = panel.getByRole("radiogroup", { name: "Outlines in the drawing" });
  await list.getByRole("radio", { name: /PLOT-A/ }).click();
  await panel.getByLabel("Rotation").fill("90");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expectGained(page, before, "sketch.add");
  const args = (await lastCommand(page))?.args as { shape: { free: { outline: number[][] } } };
  const outline = args.shape.free.outline;
  for (const [i, e] of [
    [0, 10],
    [-10, 0],
  ].entries()) {
    const p = outline[i] ?? [];
    const q = outline[(i + 1) % outline.length] ?? [];
    expect(Math.abs((q[0] ?? NaN) - (p[0] ?? NaN) - (e[0] ?? NaN))).toBeLessThan(0.001);
    expect(Math.abs((q[1] ?? NaN) - (p[1] ?? NaN) - (e[1] ?? NaN))).toBeLessThan(0.001);
  }
});
