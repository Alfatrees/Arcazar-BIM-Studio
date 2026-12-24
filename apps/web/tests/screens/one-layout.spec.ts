/**
 * B0.23 checks V13 and V14 (R13, R14; D-172 items 5 and 6, D-176 items 2 and 3, D-180): one
 * layout, in which no panel covers another at any size; and the tools of later phases hidden
 * until "Show planned tools" is chosen.
 */
import { expect, test, type Page } from "@playwright/test";
import { controls, laterOf, RIBBON_TABS } from "../../src/shell/commands.js";
import { keepInside, useSiteTool } from "../site.js";
import { openPrepared } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { bothWindows, openWorkspace, SCREENS, showPlanned } from "../workspace.js";

const RIGHT = ["none", "rules", "reports", "issues"] as const;
const SWITCHES = ["left", "figures", "ai", "commandLine", "site"] as const;
type Switch = (typeof SWITCHES)[number];

/** Presses the control that opens or closes a panel. */
async function press(page: Page, id: Switch, open: boolean): Promise<void> {
  const button = {
    left: "Project browser panel",
    figures: "Figures panel",
    ai: "Arcazar AI panel",
    commandLine: "Command line panel",
  };
  if (id !== "site") await page.getByRole("button", { name: button[id] }).click();
  else if (open) await useSiteTool(page, "Sides and angles");
  else
    await page
      .locator('[data-panel="site"]')
      .getByRole("button", { name: /^Close / })
      .click();
}

/** Opens the Rules panel or the Reports panel, or closes the one that is open. */
async function pressRight(page: Page, was: string, next: string): Promise<void> {
  if (next === "none") {
    await page
      .locator(`[data-panel="${was}"]`)
      .getByRole("button", { name: /^Close / })
      .click();
    return;
  }
  if (next === "issues") {
    await page.locator('[data-control="top-bar.top-bar.issues"]').click();
    return;
  }
  const [tab, id] =
    next === "rules" ? ["Site", "site.rules.rule-sheet"] : ["Analyze", "analyze.analyze.report"];
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await page.locator(`[data-bar="tools"] [data-control="${id}"]`).click();
}

/** The panels on screen, and every fault of the layout as it stands. */
async function look(page: Page): Promise<{ panels: string[]; faults: string[] }> {
  return page.evaluate(() => {
    const boxes = [...document.querySelectorAll("section.panel[data-panel]")]
      .map((e) => ({ id: e.getAttribute("data-panel") ?? "", e, b: e.getBoundingClientRect() }))
      .filter((p) => p.b.width > 0);
    const faults: string[] = [];
    const model = document.querySelector(".windows")?.getBoundingClientRect();
    if (model === undefined) return { panels: [], faults: ["no model on screen"] };
    // Half a pixel of rounding is no meeting.
    const near = 0.5;
    boxes.forEach((p, i) => {
      for (const q of boxes.slice(i + 1)) {
        const across = Math.min(p.b.right, q.b.right) - Math.max(p.b.left, q.b.left);
        const down = Math.min(p.b.bottom, q.b.bottom) - Math.max(p.b.top, q.b.top);
        if (across > near && down > near) faults.push(`${p.id} meets ${q.id}`);
      }
      if (
        p.b.left < model.left - near ||
        p.b.right > model.right + near ||
        p.b.top < model.top - near ||
        p.b.bottom > model.bottom + near
      )
        faults.push(`${p.id} leaves the model's place`);
      for (const c of p.e.querySelectorAll("[data-panel-head] button")) {
        const b = c.getBoundingClientRect();
        if (b.right > p.b.right + near || b.bottom > p.b.bottom + near)
          faults.push(`${p.id}: ${c.getAttribute("aria-label") ?? c.textContent} is cut off`);
      }
    });
    // Nor does a panel cover what stands in the window itself (R4).
    const own =
      ".window-bar, .maplibregl-ctrl-attrib, .maplibregl-ctrl-group, .site-chip, .plan-north";
    for (const f of document.querySelectorAll(own)) {
      const a = f.getBoundingClientRect();
      for (const p of boxes)
        if (
          a.width > 0 &&
          Math.min(a.right, p.b.right) - Math.max(a.left, p.b.left) > near &&
          Math.min(a.bottom, p.b.bottom) - Math.max(a.top, p.b.top) > near
        )
          faults.push(`${p.id} covers ${f.className}`);
    }
    const bar = document.querySelector(".window-bar")?.getBoundingClientRect();
    const credit = document.querySelector(".maplibregl-ctrl-attrib")?.getBoundingClientRect();
    if (bar && credit && credit.left < bar.right && credit.bottom > bar.top + near)
      faults.push("the map's credit lies on the bar");
    // A panel's own heading stays at its top, whatever is typed in it.
    for (const p of boxes) if (p.e.scrollTop !== 0) faults.push(`${p.id}'s heading slid away`);
    // The page never slides: nothing is scrolled, and nothing could be.
    const page = document.scrollingElement;
    if (page !== null && (page.scrollTop !== 0 || page.scrollLeft !== 0)) faults.push("scrolled");
    if (page !== null && page.scrollWidth > innerWidth) faults.push("wider than the window");
    if (page !== null && page.scrollHeight > innerHeight) faults.push("taller than the window");
    // The model's free width lies between the panels at the two sides. The command line is a
    // strip at the foot, in that middle, and takes none of the width.
    const middle = innerWidth / 2;
    const sides = boxes.filter((p) => p.id !== "commandLine");
    const from = Math.max(
      0,
      ...sides.filter((p) => p.b.left + p.b.width / 2 < middle).map((p) => p.b.right),
    );
    const to = Math.min(
      innerWidth,
      ...sides.filter((p) => p.b.left + p.b.width / 2 >= middle).map((p) => p.b.left),
    );
    if (to - from < innerWidth / 2)
      faults.push(`the model keeps ${String(to - from)} of ${String(innerWidth)} px`);
    return { panels: boxes.map((p) => p.id).sort(), faults };
  });
}

/** Under this width one side is open at a time (D-180 item 1): 8 + 280 + 320 + 8 = 616 px of
 * panels leave half of the width from 1,232 px on. */
const BOTH_SIDES = 1240;

for (const [width, height] of [
  [1024, 700],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
] as const) {
  test(`V13: no combination of panels meets, slides the page or takes half the width, at ${String(width)} px`, async ({
    page,
  }) => {
    // 128 combinations, each reached by its buttons.
    test.setTimeout(240_000);
    await keepInside(page);
    await openWorkspace(page);
    await page.setViewportSize({ width, height });
    const open: Record<Switch, boolean> = {
      left: true,
      figures: false,
      ai: true,
      commandLine: false,
      site: false,
    };
    const both = width >= BOTH_SIDES;
    // The page hears of its new size a frame later, and puts one side away under that width.
    await expect.poll(async () => (await look(page)).panels.includes("ai")).toBe(both);
    const LEFT = ["left", "figures", "site"];
    const seen = new Set<string>();
    let right = "none";
    let side = "left";
    const check = async () => {
      const { panels, faults } = await look(page);
      const asked = [...SWITCHES.filter((s) => open[s]), ...(right === "none" ? [] : [right])];
      const shown = asked.filter(
        (id) => both || id === "commandLine" || LEFT.includes(id) === (side === "left"),
      );
      expect(panels, "the panels asked for").toEqual(shown.sort());
      // The windows measure the panels a frame after they change.
      if (faults.length > 0)
        await expect.poll(async () => (await look(page)).faults, asked.join(", ")).toEqual([]);
      seen.add([...asked].sort().join(" "));
    };
    await check();
    if (both) {
      // One switch changes at a time (a Gray code), so every combination is passed once.
      for (const next of RIGHT) {
        if (next !== right) {
          await pressRight(page, right, next);
          right = next;
          await check();
        }
        for (let step = 1; step < 2 ** SWITCHES.length; step++) {
          const id = SWITCHES[Math.log2(step & -step)] as Switch;
          open[id] = !open[id];
          await press(page, id, open[id]);
          await check();
        }
      }
      expect(seen.size).toBe(RIGHT.length * 2 ** SWITCHES.length);
      await page.screenshot({ path: `${SCREENS}/one-layout-${String(width)}.png` });
      return;
    }
    // One side at a time: each side in all its combinations, the command line with it.
    const walk = async (switches: readonly Switch[]) => {
      for (let step = 1; step < 2 ** switches.length; step++) {
        const id = switches[Math.log2(step & -step)] as Switch;
        open[id] = !open[id];
        await press(page, id, open[id]);
        await check();
      }
    };
    await walk(["figures", "site", "left", "commandLine"]);
    await page.screenshot({ path: `${SCREENS}/one-layout-${String(width)}-left.png` });
    side = "right";
    // Put away, Arcazar AI is brought back by its button, still open.
    await press(page, "ai", true);
    await check();
    for (const next of RIGHT) {
      if (next !== right) {
        await pressRight(page, right, next);
        right = next;
        await check();
      }
      await walk(["ai", "commandLine"]);
    }
    await page.screenshot({ path: `${SCREENS}/one-layout-${String(width)}-right.png` });
    // Left: 2^4. Right: 4 × 2^2, each beside what the left side holds.
    expect(seen.size).toBeGreaterThanOrEqual(2 ** 4 + RIGHT.length * 2 ** 2 - 2);
    // The left side comes back with what it held.
    side = "left";
    open.left = true;
    await press(page, "left", true);
    await check();
  });
}

test("V13: with rooms drawn, the planning checks stand among the panels of the left", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openPrepared(page, "grid-rooms");
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator('section[data-panel="planning"]')).toBeVisible();
  const open: Record<Switch, boolean> = {
    left: true,
    figures: false,
    ai: true,
    commandLine: false,
    site: false,
  };
  const switches = ["left", "figures", "site", "commandLine"] as const;
  for (let step = 1; step < 2 ** switches.length; step++) {
    const id = switches[Math.log2(step & -step)] as Switch;
    open[id] = !open[id];
    await press(page, id, open[id]);
    await expect.poll(async () => (await look(page)).faults, `after ${id}`).toEqual([]);
    expect((await look(page)).panels).toContain("planning");
  }
});

/** Drags a panel's grip to a point of the page. */
async function dragGrip(page: Page, title: string, to: [number, number]): Promise<void> {
  const box = await page.getByRole("button", { name: `Resize ${title}` }).boundingBox();
  if (box === null) throw new Error(`${title} has no grip on screen`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 5 });
  await page.mouse.up();
}

test("V13: panels dragged as large as they go leave the model half the width, and its bar, buttons and credit clear", async ({
  page,
}) => {
  await keepInside(page);
  await openWorkspace(page);
  for (const width of [1240, 1366]) {
    await page.setViewportSize({ width, height: 768 });
    if (width === 1240) {
      await press(page, "commandLine", true);
      await pressRight(page, "none", "rules");
    }
    await dragGrip(page, "Project browser", [width - 10, 700]);
    await dragGrip(page, "Rules", [10, 700]);
    await dragGrip(page, "Command line", [width / 2, 5]);
    await expect.poll(async () => (await look(page)).faults, String(width)).toEqual([]);
  }
  // Made wide in a wide window, they give way when the window is made smaller.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await dragGrip(page, "Rules", [1000, 700]);
  await expect.poll(async () => (await look(page)).faults).toEqual([]);
  await page.setViewportSize({ width: 1240, height: 768 });
  await expect.poll(async () => (await look(page)).faults).toEqual([]);
  await page.screenshot({ path: `${SCREENS}/one-layout-largest.png` });
});

test("V13: in two windows, with planned tools shown, no panel covers either window's bar", async ({
  page,
}) => {
  await keepInside(page);
  await openWorkspace(page);
  await page.setViewportSize({ width: 1240, height: 768 });
  await showPlanned(page);
  await bothWindows(page);
  await expect.poll(async () => (await look(page)).faults).toEqual([]);
});

test("Fit with the command line open loses only the room the command line takes", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await page.setViewportSize({ width: 1366, height: 768 });
  const ratioAfterFit = async () => {
    await page
      .locator('[data-window="plan"]')
      .getByRole("button", { name: "Fit", exact: true })
      .click();
    await page.waitForTimeout(600);
    const words = await page.locator('[data-window="plan"] .window-bar').innerText();
    return Number((/1:([\d,]+)/.exec(words)?.[1] ?? "").replaceAll(",", ""));
  };
  const before = await ratioAfterFit();
  await press(page, "commandLine", true);
  const after = await ratioAfterFit();
  // The window is 604 px high; the bar takes about 44 px at its foot and as much at its head: 516
  // px are free. The command line, 180 px and its gap of 8, leaves 328: 516 / 328 = 1.6 times.
  expect(before).toBeGreaterThan(0);
  expect(after / before).toBeGreaterThanOrEqual(1);
  expect(after / before).toBeLessThan(1.8);
});

test("in a narrow window a site tool pressed again comes back, with its typed values", async ({
  page,
}) => {
  await keepInside(page);
  await openWorkspace(page);
  await page.setViewportSize({ width: 1100, height: 768 });
  await useSiteTool(page, "Coordinates");
  const latitude = page.locator('[data-panel="site"]').getByLabel("Latitude");
  await latitude.fill("26.85");
  await press(page, "ai", true);
  await expect(latitude).toBeHidden();
  await page.locator('[data-bar="tools"] [data-control="site.location.coordinates"]').click();
  await expect(latitude).toBeVisible();
  await expect(latitude).toHaveValue("26.85");
});

test("a value half typed in Rules is still there after a look at Reports", async ({ page }) => {
  await openPrepared(page, "plot");
  await attachSheet(page);
  const rules = page.locator('[data-panel="rules"]');
  await rules.locator('[data-value="coverage.max"] .rules-value-head').click();
  await rules.getByRole("button", { name: "Correct", exact: true }).click();
  const typed = rules.getByLabel("Corrected value");
  await typed.fill("12");
  await rules.getByRole("tab", { name: "Reports" }).click();
  await expect(typed).toBeHidden();
  await page.locator('[data-panel="reports"]').getByRole("tab", { name: "Rules" }).click();
  await expect(typed).toHaveValue("12");
});

test("V13: a side made wider takes its panels with it and still meets no other", async ({
  page,
}) => {
  await openWorkspace(page);
  await press(page, "figures", true);
  await press(page, "commandLine", true);
  const box = async (id: string) => {
    const b = await page.locator(`section[data-panel="${id}"]`).boundingBox();
    if (b === null) throw new Error(`${id} is not on screen`);
    return b;
  };
  const grip = page.getByRole("button", { name: "Resize Project browser" });
  await grip.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  // 5 steps of 10 px on 280 px.
  expect((await box("left")).width).toBe(330);
  expect((await box("figures")).width).toBe(330);
  expect((await look(page)).faults).toEqual([]);
});

test("V14: only the tools that work, until Show planned tools is chosen", async ({ page }) => {
  test.setTimeout(120_000);
  await openWorkspace(page);
  const tabs = page.locator('[data-bar="tabs"] [role="tab"]');
  const planned = page.locator("[data-phase]:visible, [data-later]:visible");
  const walk = async (all: boolean) => {
    const shown = RIBBON_TABS.filter((t) => all || t.later === undefined);
    await expect(tabs).toHaveText(shown.map((t) => t.name));
    for (const tab of shown.filter((t) => t.name !== "File")) {
      await page.getByRole("tab", { name: tab.name, exact: true }).click();
      if (!all) await expect(planned, tab.name).toHaveCount(0);
      for (const group of tab.groups) {
        const tools = controls.filter(
          (c) => c.tab === tab.name && c.group === group.name && (all || laterOf(c) === undefined),
        );
        const arrow = page.getByRole("button", { name: `All ${group.label} tools` });
        await expect(arrow, `${tab.name}, ${group.label}`).toHaveCount(tools.length > 0 ? 1 : 0);
        if (tools.length === 0) continue;
        await arrow.click();
        const items = page.getByRole("dialog").locator("[data-control]");
        const found = await items.evaluateAll((e) =>
          e.map((i) => [i.getAttribute("data-control"), i.getAttribute("data-phase")]),
        );
        expect(found).toEqual(tools.map((c) => [c.id, laterOf(c) ?? null]));
        await expect(page.getByRole("dialog")).toContainText(
          `${String(tools.length)} ${tools.length === 1 ? "tool" : "tools"}`,
        );
        await page.keyboard.press("Escape");
      }
    }
  };
  await walk(false);
  // The File menu and Settings hold to it too.
  await page.getByRole("tab", { name: "File", exact: true }).click();
  await expect(page.getByRole("menu", { name: "File" }).getByRole("menuitem")).toHaveCount(
    controls.filter((c) => c.tab === "File" && laterOf(c) === undefined).length,
  );
  await page.keyboard.press("Escape");
  await page.screenshot({ path: `${SCREENS}/planned-tools-hidden.png` });

  await page.getByRole("tab", { name: "View", exact: true }).click();
  const button = page.getByRole("button", { name: "Show planned tools", exact: true });
  await expect(button).toHaveAttribute("aria-pressed", "false");
  // By keyboard, as by pointer.
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await walk(true);
  await page.screenshot({ path: `${SCREENS}/planned-tools-shown.png` });

  // The choice is kept on this browser, and Settings shows the planned sections with it.
  await page.reload();
  await expect(tabs).toHaveCount(RIBBON_TABS.length);
  await page.goto("/settings");
  await expect(page.locator(".settings-nav [data-phase]").first()).toBeVisible();
  await page.goBack();
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await button.click();
  await expect(planned).toHaveCount(0);
});
