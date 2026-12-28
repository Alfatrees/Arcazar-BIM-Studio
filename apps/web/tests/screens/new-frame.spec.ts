/**
 * B0.24 step 3, point 10: the frame of the new screen, its tabs, its row of tools, the drop-down
 * of views and the small box. Checks V12 (R16 to R18), V16 (R24, R34) for what stands in the
 * frame, V21 (R32, R33) and the second half of V15.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { controls, laterOf } from "../../src/shell/commands.js";
import { ask, clickAt, commandCount, openPrepared, screenOf, shown as asShown } from "../canvas.js";
import { linkReady } from "../session.js";
import { newTheme, openWorkspace, SCREENS, toNewScreen } from "../workspace.js";

const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 800, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];

const boxOf = async (l: Locator) => {
  const box = await l.boundingBox();
  if (box === null) throw new Error("not on the screen");
  return box;
};

/** What is wrong with the frame: a page that scrolls, controls over each other, cut or too small. */
const faults = (page: Page, touch: boolean) =>
  page.evaluate((finger) => {
    const said: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight) said.push("page scrolls");
    const name = (e: Element) => e.getAttribute("aria-label") ?? e.textContent;
    for (const bar of document.querySelectorAll(".top-row, .tools-row, .rail, .foot")) {
      const b = bar.getBoundingClientRect();
      const all = [...bar.querySelectorAll("button")].map((e) => ({
        e,
        r: e.getBoundingClientRect(),
      }));
      all.forEach(({ e, r }, i) => {
        if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1)
          said.push(`outside its row: ${name(e)}`);
        if (r.bottom > b.bottom + 1) said.push(`below its row: ${name(e)}`);
        if (e.scrollWidth > e.clientWidth + 1) said.push(`cut: ${name(e)}`);
        if (finger && (r.width < 43.5 || r.height < 43.5))
          said.push(`small: ${name(e)} ${String(r.width)} by ${String(r.height)}`);
        for (const other of all.slice(i + 1)) {
          const x = Math.min(r.right, other.r.right) - Math.max(r.left, other.r.left);
          const y = Math.min(r.bottom, other.r.bottom) - Math.max(r.top, other.r.top);
          if (x > 1 && y > 1) said.push(`over each other: ${name(e)}, ${name(other.e)}`);
        }
      });
    }
    return said;
  }, touch);

const TABS = [
  "Site",
  "Concept",
  "Architecture",
  "Structure",
  "Mechanical",
  "Electrical",
  "Plumbing and Fire",
  "Annotate",
  "Analyze",
  "Render",
  "View",
  "Manage",
];

/** Opens a discipline from its tab, or from the list where the row has no room for it. */
async function discipline(page: Page, name: string) {
  const tab = page.locator(".top-row").getByRole("tab", { name, exact: true });
  if ((await tab.count()) > 0) {
    await tab.click();
    return;
  }
  await page.getByRole("button", { name: /^(More disciplines|Discipline: )/ }).click();
  await page
    .getByRole("menu", { name: "Disciplines" })
    .locator(".menu-item")
    .filter({ has: page.getByText(name, { exact: true }) })
    .click();
}

for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });
    test("the frame stands still and whole on every tab, light and dark", async ({ page }) => {
      test.setTimeout(90_000);
      await openPrepared(page, "block");
      await toNewScreen(page);
      await page.setViewportSize({ width, height });
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        for (const tab of TABS) {
          await discipline(page, tab);
          expect(await faults(page, touch), `${tab}, ${theme}`).toEqual([]);
        }
        await discipline(page, "Concept");
        // Every list of the frame opens inside the window, and Escape closes it.
        const openers = page.locator(".new-frame .anchor > :first-child");
        for (const opener of await openers.all()) {
          const button =
            (await opener.getAttribute("type")) === null ? opener.locator("button") : opener;
          await button.click();
          const placed = await boxOf(page.locator(".placed"));
          expect(placed.x).toBeGreaterThanOrEqual(0);
          expect(placed.y).toBeGreaterThanOrEqual(0);
          expect(placed.x + placed.width).toBeLessThanOrEqual(width);
          expect(placed.y + placed.height).toBeLessThanOrEqual(height);
          if (touch) {
            const least = await page
              .locator(".placed .menu-item")
              .evaluateAll((all) => Math.min(...all.map((e) => e.getBoundingClientRect().height)));
            expect(least).toBeGreaterThanOrEqual(43.5);
          }
          await page.keyboard.press("Escape");
          await expect(page.locator(".placed")).toHaveCount(0);
        }
        await page.mouse.move(width / 2, height / 2);
        const look = await new AxeBuilder({ page })
          .include(".new-frame")
          .exclude("[data-slot]")
          .withRules(["color-contrast", "button-name", "aria-allowed-attr"])
          .analyze();
        expect(
          look.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(" ")}`)),
        ).toEqual([]);
        await page.screenshot({
          path: `${SCREENS}/frame-${String(width)}-${theme.toLowerCase()}.png`,
        });
      }
    });
  });
}

test("R17: the model has its share, and nothing moves when a panel opens", async ({ page }) => {
  await openPrepared(page, "block");
  await toNewScreen(page);
  await linkReady(page);
  const share = async () => {
    const w = await boxOf(page.locator(".windows"));
    return (w.width * w.height) / (1440 * 900);
  };
  expect(await share()).toBeGreaterThanOrEqual(0.8);
  const plan = () => screenOf(page, [15, 20]);
  const before = { window: await boxOf(page.locator(".windows")), camera: await plan() };
  for (const word of ["Views", "Layers", "Elements", "Rules", "Issues", "Reports", "Activity"]) {
    const box = page.locator(".rail").getByRole("button", { name: word });
    await box.click();
    await expect(box).toHaveAttribute("aria-expanded", "true");
    expect({ window: await boxOf(page.locator(".windows")), camera: await plan() }).toEqual(before);
    await box.click();
    await expect(box).toHaveAttribute("aria-expanded", "false");
  }
  await page.keyboard.press("F4");
  await expect(page.locator(".tools-row")).toHaveCount(0);
  expect(await share()).toBeGreaterThanOrEqual(0.85);
  // A panel opened while the row is folded does not bring the row back.
  await page.locator(".rail").getByRole("button", { name: "Layers" }).click();
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
  await expect(page.locator(".tools-row")).toHaveCount(0);
  await page.keyboard.press("F4");
  await expect(page.locator(".tools-row")).toBeVisible();
});

test("only the drawing, and back by a button", async ({ page }) => {
  await openWorkspace(page);
  await toNewScreen(page);
  await page.getByRole("button", { name: "Settings, theme, help and account" }).click();
  await page.getByRole("menuitem", { name: "Only the drawing" }).click();
  const window = await boxOf(page.locator(".windows"));
  expect(window).toEqual({ x: 0, y: 0, width: 1440, height: 900 });
  await page.getByRole("button", { name: "Show the tools" }).click();
  await expect(page.locator(".tools-row")).toBeVisible();
});

test("R16, R34: every tool of the list is reached; a planned one is grey and does nothing", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openWorkspace(page);
  await toNewScreen(page);
  // What the new screen has and the present one has not: these five of B0.28, and no other.
  const ahead = [
    "view.windows.four",
    "view.views.elevations",
    "view.views.sections",
    "view.views.section-line",
    "view.views.elevation-line",
  ];
  const grey = controls.filter((c) => ahead.includes(c.id)).map((c) => laterOf(c));
  expect(grey).toEqual(ahead.map(() => "B0.28"));
  const skipped = ["Panels", "Settings", "Top bar", "File", "Home"];
  const reached = new Set<string>();
  const status = page.locator("[data-status-message]");
  const check = async (c: (typeof controls)[number], e: Locator) => {
    const later = ahead.includes(c.id) ? undefined : laterOf(c);
    reached.add(c.id);
    if (later === undefined) {
      await expect(e, c.id).not.toHaveAttribute("aria-disabled", "true");
      return;
    }
    await expect(e, c.id).toHaveAttribute("aria-disabled", "true");
    await expect(e, c.id).toHaveAttribute("data-phase", later);
    await e.focus();
    await expect(page.getByRole("tooltip"), c.id).toContainText(`arrives in ${later}`);
    const was = await status.textContent();
    await e.press("Enter");
    expect(await status.textContent(), c.id).toBe(was);
  };
  for (const tab of TABS) {
    await discipline(page, tab);
    const row = page.locator(".tools-row");
    const tools = controls.filter(
      (c) => c.tab === tab && !skipped.includes(tab) && !(tab === "Concept" && c.group === "Edit"),
    );
    for (const c of tools) {
      const inRow = row.locator(`[data-control="${c.id}"]`);
      if ((await inRow.count()) === 0) {
        const group = c.group.charAt(0).toUpperCase() + c.group.slice(1);
        await row.getByRole("button", { name: new RegExp(`^All \\d+ tools of ${group}$`) }).click();
        await check(c, page.getByRole("menu").locator(`[data-control="${c.id}"]`));
        await page.keyboard.press("Escape");
      } else await check(c, inRow);
    }
  }
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  for (const c of controls.filter((x) => x.tab === "Home"))
    await check(c, page.getByRole("menu").locator(`[data-control="${c.id}"]`));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Project and file/ }).click();
  for (const c of controls.filter((x) => x.tab === "File"))
    await check(c, page.getByRole("menu").locator(`[data-control="${c.id}"]`));
  await page.keyboard.press("Escape");
  const twins = controls.filter((c) => c.tab === "Concept" && c.group === "Edit").length;
  const listed = controls.filter((c) => !["Panels", "Settings", "Top bar"].includes(c.tab)).length;
  expect(reached.size).toBe(listed - twins);
});

test("a tool from the row and one from Edit do their work", async ({ page }) => {
  await openPrepared(page, "plot");
  await toNewScreen(page);
  await linkReady(page);
  const before = await commandCount(page);
  const tool = page.locator(".tools-row").getByRole("button", { name: "Box", exact: true });
  await tool.click();
  await expect(tool).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-cue]")).toContainText("Box: type a width and depth");
  await clickAt(page, [15, 20]);
  await expect.poll(() => commandCount(page)).toBe(before + 1);
  await page.getByRole("button", { name: "Leave the tool" }).click();
  await expect(tool).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.screenshot({ path: `${SCREENS}/frame-edit.png` });
  await page.getByRole("menuitem", { name: "Measure" }).click();
  await expect(page.getByRole("button", { name: "Edit: Measure" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("[data-cue]")).toContainText("Measure: click two points.");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => page.locator("[data-plan]").getAttribute("data-hash")).not.toBeNull();
});

test("V21: one drop-down holds the views, by mouse and by keyboard", async ({ page }) => {
  await openPrepared(page, "block");
  await toNewScreen(page);
  const button = page.getByRole("button", { name: /^View: / });
  await expect(button).toHaveText("Plan");
  const fitted = await page.locator(".foot [data-plan-scale]").textContent();
  const windows = page.locator("[data-window]");
  const shown = () => windows.evaluateAll((all) => all.map((w) => w.getAttribute("data-window")));
  const cases: [string, string[]][] = [
    ["3D", ["3d"]],
    ["Plan and 3D", ["plan", "3d"]],
    ["Programme", ["programme"]],
    ["Plan and Programme", ["plan", "programme"]],
    ["Plan", ["plan"]],
  ];
  for (const [name, expected] of cases) {
    await button.click();
    await page.getByRole("menuitemradio", { name, exact: true }).click();
    await expect(button).toHaveText(name);
    await expect.poll(shown).toEqual(expected);
  }
  // The plan that comes back stands as it opened: whole in its window.
  await expect(page.locator(".foot [data-plan-scale]")).toHaveText(fitted ?? "");
  await button.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "Views" });
  await page.screenshot({ path: `${SCREENS}/frame-views.png` });
  await expect(menu.locator('[aria-checked="true"]')).toHaveCount(1);
  // Nothing in it is grey.
  await expect(menu.locator("[data-phase], [aria-disabled]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(button).toBeFocused();
  // Elevations, sections and four windows open (B0.28).
  const choose = async (...path: string[]) => {
    await button.click();
    for (const name of path) await page.locator(`.menu [data-choice="${name}"]`).click();
  };
  await choose("elevation", "elevation.north");
  await expect(button).toHaveText("North elevation");
  await expect.poll(shown).toEqual(["elevation"]);
  await expect(page.locator('[data-window="elevation"] [data-ready]')).toBeVisible();
  await choose("section", "draw-section");
  await expect.poll(shown).toEqual(["plan"]);
  await expect(page.locator("[data-plan]")).toHaveAttribute("data-tool", "section");
  await clickAt(page, [11, 18]);
  await clickAt(page, [19, 18]);
  const cut = async () =>
    (await ask<{ key: string; kind: string }[]>(page, "views")).find((v) => v.kind === "section");
  await expect.poll(cut).toBeDefined();
  await choose("section", (await cut())?.key ?? "");
  await expect(button).toHaveText("Section A");
  await expect.poll(shown).toEqual(["section"]);
  await expect(page.locator('[data-window="section"] [data-ready]')).toBeVisible();
  await choose("four");
  await expect(button).toHaveText("Four windows");
  await expect.poll(shown).toEqual(["plan", "elevation", "section", "3d"]);
  await choose("plan");
  await expect.poll(shown).toEqual(["plan"]);
});

test("R33: the box is small, and each side can be chosen", async ({ page }) => {
  await openPrepared(page, "block");
  await toNewScreen(page);
  await page.getByRole("button", { name: /^View: / }).click();
  await page.getByRole("menuitemradio", { name: "3D", exact: true }).click();
  const box = page.locator(".view-box-drawing");
  const size = await boxOf(box);
  expect(size.width).toBeLessThanOrEqual(42);
  expect(size.height).toBeLessThanOrEqual(44);
  const current = page.locator('.view-box-face[aria-current="true"]');
  for (const [name, face] of [
    ["Right, from the east", "right"],
    ["Back, from the north", "back"],
    ["Left, from the west", "left"],
    ["Bottom, from below", "bottom"],
    ["Front, from the south", "front"],
    ["Top, from above", "top"],
  ] as const) {
    await page.getByRole("button", { name: "Look from" }).click();
    await page.getByRole("menuitemradio", { name }).click();
    await expect(current).toHaveAttribute("data-face", face);
  }
  await page.getByRole("button", { name: "Look from" }).click();
  await page.getByRole("menuitem", { name: /South-east/ }).click();
  // By the drawing itself.
  await page.locator('[data-face="right"]').click();
  await expect(current).toHaveAttribute("data-face", "right");
  await page.screenshot({ path: `${SCREENS}/frame-3d.png` });
});

test("the foot: figures of the core, snap, labels, zoom and fit", async ({ page }) => {
  await openPrepared(page, "programme");
  await toNewScreen(page);
  await linkReady(page);
  const totals = await ask<Record<string, number>>(page, "site_totals");
  expect(totals.far_achieved).toBeGreaterThan(0);
  expect(totals.ground_coverage).toBeGreaterThan(0);
  await expect(page.locator('[data-foot="far"] b')).toHaveText(
    asShown(totals.far_achieved ?? NaN, 2),
  );
  await expect(page.locator('[data-foot="coverage"] b')).toHaveText(
    asShown(totals.ground_coverage ?? NaN, 2),
  );
  const foot = page.locator(".foot");
  await foot.getByRole("button", { name: "Zoom in" }).focus();
  const words = await boxOf(page.getByRole("tooltip"));
  expect(words.y + words.height).toBeLessThanOrEqual(900);
  await foot.getByRole("button", { name: "Snap on" }).click();
  await expect(foot.getByRole("button", { name: "Snap off" })).toBeVisible();
  await foot.getByRole("button", { name: /^Labels (on|off)$/ }).click();
  // Without its labels the drawing is less wide.
  await expect(page.locator("[data-sheet-label]")).toHaveCount(0);
  await foot.getByRole("button", { name: "Fit", exact: true }).click();
  const scale = foot.locator("[data-plan-scale]");
  const first = await scale.textContent();
  await foot.getByRole("button", { name: "Zoom in" }).click();
  await expect(scale).not.toHaveText(first ?? "");
  await foot.getByRole("button", { name: "Fit", exact: true }).click();
  await expect(scale).toHaveText(first ?? "");
  await page.locator(".foot-figures").click();
  // The figures stand in the panel Rules, with the same numbers as the foot (point 11).
  const rules = page.locator('[data-panel="left"]');
  await expect(rules).toHaveAttribute("aria-label", "Rules");
  await expect(rules.getByRole("button", { name: "Figures" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(rules).toContainText(asShown(totals.far_achieved ?? NaN, 2));
});

test("the level is chosen in the foot, and a level's rooms are drawn", async ({ page }) => {
  await openPrepared(page, "block-three-floors");
  await toNewScreen(page);
  await linkReady(page);
  // A button once the levels are there; until then only a reading.
  const level = page.locator(".foot button[data-level]");
  await level.click();
  const levels = page.getByRole("menu", { name: "Level" }).getByRole("menuitemradio");
  await expect(levels).toHaveCount(3);
  const last = levels.last();
  const name = (await last.locator(".menu-label").textContent()) ?? "";
  await last.click();
  await expect(level).toHaveAttribute("aria-label", `Level: ${name}`);
  await expect(page.locator('[data-window="plan"]')).toHaveAttribute("aria-label", `Plan, ${name}`);
  await page.locator(".tools-row").getByRole("button", { name: "Room", exact: true }).click();
  const options = await boxOf(page.locator("[data-tool-options]"));
  // Neither the tool's options nor what it asks for covers the fitted drawing.
  const north = await screenOf(page, [15, 25]);
  const south = await screenOf(page, [15, 15]);
  expect(options.y + options.height).toBeLessThanOrEqual(north.y);
  expect((await boxOf(page.locator("[data-cue]"))).y).toBeGreaterThanOrEqual(south.y);
  await page.screenshot({ path: `${SCREENS}/frame-level.png` });
});

test("V15: what is drawn on the new screen is there on the present one", async ({ page }) => {
  await openPrepared(page, "plot");
  await toNewScreen(page);
  await linkReady(page);
  const project = page.url();
  const before = await commandCount(page);
  await page.locator(".tools-row").getByRole("button", { name: "Bubble", exact: true }).click();
  await clickAt(page, [15, 20]);
  await expect.poll(() => commandCount(page)).toBe(before + 1);
  const hash = await page.evaluate(() => window.arcazar?.stateHash());
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  await page.goto("/settings");
  await page.getByRole("checkbox", { name: "Use the new screen" }).uncheck();
  await page.goto(project);
  await page.locator(".workspace[data-shell-ready]").waitFor();
  await expect(page.locator(".new-frame")).toHaveCount(0);
  await linkReady(page);
  await expect(page.locator("[data-plan]")).toHaveAttribute("data-hash", hash ?? "");
});

test("B0.26 F46, F48 to F50: undo when there is a step, one row of fields, no words marked", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  await toNewScreen(page);
  await linkReady(page);
  const undo = page.locator(".top-row").getByRole("button", { name: "Undo", exact: true });
  const redo = page.locator(".top-row").getByRole("button", { name: "Redo", exact: true });
  await expect(redo).toHaveAttribute("aria-disabled", "true");
  const before = await commandCount(page);
  await page.locator(".tools-row").getByRole("button", { name: "Box", exact: true }).click();
  await clickAt(page, [15, 20]);
  await expect.poll(() => commandCount(page)).toBe(before + 1);
  await expect(undo).not.toHaveAttribute("aria-disabled");
  await undo.click();
  await expect(redo).not.toHaveAttribute("aria-disabled");
  await redo.click();
  await expect(redo).toHaveAttribute("aria-disabled", "true");

  await page.keyboard.press("Control+a");
  expect(await page.evaluate(() => getSelection()?.toString() ?? "")).toBe("");

  // The box just drawn is chosen; its Parameters go when the Programme has the whole window.
  await page.getByRole("button", { name: "Leave the tool" }).click();
  await clickAt(page, [15, 20]);
  await expect(page.locator('[data-panel="parameters"]')).toBeVisible();
  await page.locator(".tools-row").getByRole("button", { name: "Room list", exact: true }).click();
  await expect(page.locator("[data-programme-empty]")).toContainText("there is no programme yet");
  await expect(page.locator('[data-panel="parameters"]')).toBeHidden();
  const fields = page.getByRole("group", { name: "New room" }).locator(".field");
  const tops = await fields.evaluateAll((all) => all.map((f) => f.getBoundingClientRect()));
  expect(tops.length).toBe(4);
  for (const f of tops) {
    expect(f.top).toBeCloseTo(tops[0]?.top ?? 0, 0);
    expect(f.width).toBeLessThan(400);
  }
  await page.screenshot({ path: `${SCREENS}/frame-room-list.png` });
});

test("B0.26 F10: a plot just drawn is fitted with its text, clear of the chat", async ({
  page,
}) => {
  await openPrepared(page, "empty");
  await toNewScreen(page);
  await linkReady(page);
  await page.locator(".rail").getByRole("button", { name: "Site" }).click();
  const panel = page.locator('[data-panel="left"]');
  await panel.getByRole("button", { name: "Bearings and distances" }).click();
  const sides = [
    ["12", "90"],
    ["22", "0"],
    ["12", "270"],
    ["22", "180"],
  ] as const;
  for (const [i, [length, bearing]] of sides.entries()) {
    await panel.getByLabel(`Side ${String(i + 1)} length`).fill(length);
    await panel.getByLabel(`Side ${String(i + 1)} bearing`).fill(bearing);
  }
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".sheet-text")).toContainText("264.00 m²");
  const under = () =>
    page.evaluate(() => {
      const chat = document.querySelector(".chat")?.getBoundingClientRect().top ?? 0;
      const all = [...document.querySelectorAll(".sheet-text text")];
      return Math.max(...all.map((e) => e.getBoundingClientRect().bottom)) - chat;
    });
  await expect.poll(under).toBeLessThanOrEqual(1);
});
