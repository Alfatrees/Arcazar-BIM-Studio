/**
 * Shared steps for the plan and 3D browser tests (B0.5 module E, checks V8, V9 and V23).
 *
 * The plan window offers two test hooks on the page's link (`window.arcazar.plan`): where a
 * point of the site's local grid is on the screen, and how many pixels a metre is. A test uses
 * them to aim the mouse, as a person aims by eye. Every number a test expects comes from the
 * specification or a formula written beside it.
 */
import { expect, type Page } from "@playwright/test";
import type { RawCommand } from "../src/state/generated/core-api.js";
import { keepInside, useSiteTool } from "./site.js";
import { inStep, linkReady, signIn, signInPage, type Person } from "./session.js";
import { openWorkspace } from "./workspace.js";

/**
 * The plot F2 of B0.2, a 30 by 40 m rectangle of 1200 m² with corners (0, 0), (30, 0),
 * (30, 40) and (0, 40), as its four sides are typed in Site > Bearings and distances from the
 * start point (0, 0): bearings clockwise from north, metres.
 */
const F2_SIDES: [string, string][] = [
  ["30", "90"],
  ["40", "0"],
  ["30", "270"],
  ["40", "180"],
];

/** Types F2 on screen (Site > Bearings and distances, Apply), then closes the Site panel and
 * goes back to the Concept tab, where the plan opens. */
export async function typeF2(page: Page): Promise<void> {
  await useSiteTool(page, "Bearings and distances");
  const panel = page.locator('[data-panel="site"]');
  for (const [i, [length, bearing]] of F2_SIDES.entries()) {
    await panel.getByLabel(`Side ${String(i + 1)} length`).fill(length);
    await panel.getByLabel(`Side ${String(i + 1)} bearing`).fill(bearing);
  }
  // 30 × 40 = 1200 m², within 0.01 m².
  const previewArea = async () =>
    Number(await page.locator("[data-plot-preview]").getAttribute("data-area"));
  await expect.poll(async () => Math.abs((await previewArea()) - 1200)).toBeLessThan(0.01);
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect
    .poll(async () =>
      Math.abs((await ask<{ plot_area: number }>(page, "site_totals")).plot_area - 1200),
    )
    .toBeLessThan(0.01);
  await panel.getByRole("button", { name: "Close Bearings and distances" }).click();
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await drawn(page);
}

/** Opens a new project at 1440 by 900 with the plan drawn; with `plot`, F2 is typed first on
 * screen. */
export async function openPlan(page: Page, plot = true): Promise<void> {
  await keepInside(page);
  await openWorkspace(page);
  await linkReady(page);
  await inStep(page);
  await page.locator("[data-plan][data-ready]").waitFor();
  if (plot) await typeF2(page);
}

/** The prepared models of `tests/fixtures/` (D-131 item 5); each file says how it was made. */
export type Prepared =
  | "empty"
  | "plot"
  | "block"
  | "block-three-floors"
  | "grid-rooms"
  | "feet-block"
  | "programme"
  | "programme-linked"
  | "bent-front";

/**
 * Opens a prepared model at 1440 by 900 with the plan drawn: a new test person's project, made by
 * the harness from the commands saved in `tests/fixtures/<name>.json` (recorded on screen by
 * `record-fixtures.ts`). For tests whose subject is not the building of that model; the try-out
 * walks and the tests of a tool's own clicks, drags and typing build through the screen (D-131).
 */
export async function openPrepared(page: Page, name: Prepared): Promise<Person> {
  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const who = await signIn(page.request);
  await signInPage(page, who);
  const answer = await page.request.post("/dev/fixture", {
    headers: who.headers,
    data: { fixture: name },
  });
  expect(answer.status(), await answer.text()).toBe(200);
  const { project } = (await answer.json()) as { project: string };
  await page.goto(`/projects/${project}`);
  await page.locator("[data-shell-ready]").waitFor();
  await linkReady(page);
  await inStep(page);
  await page.locator("[data-plan][data-ready]").waitFor();
  await drawn(page);
  return who;
}

/**
 * Selects the block of a prepared model as a person would, with Select and a click at `at` (the
 * prepared blocks are centred at (15, 20)), and shows Properties, as `blockOnScreen` leaves it.
 * Returns the block's identity.
 */
export async function pickBlock(page: Page, at: [number, number] = [15, 20]): Promise<string> {
  await useTool(page, "Select");
  await clickAt(page, at);
  const id = await selected(page);
  expect((await ask<{ kind: string }>(page, "object", { id })).kind).toBe("block");
  await showProperties(page);
  return id;
}

/** Waits until the plan, if open, draws the core's present state; a large change may be given
 * longer than the default 5 seconds. */
export async function drawn(page: Page, timeout?: number): Promise<void> {
  if ((await page.locator("[data-plan]").count()) === 0) return;
  const hash = await page.evaluate(() => window.arcazar?.stateHash());
  await expect(page.locator("[data-plan]")).toHaveAttribute("data-hash", hash ?? "", { timeout });
}

/** Applies one command through the page's link, as an agent would (D-045), and waits until
 * the plan draws the result. */
export async function apply(page: Page, command: RawCommand): Promise<void> {
  await page.evaluate(async (c) => {
    await window.arcazar?.apply(c);
  }, command);
  await drawn(page);
}

/** A named question of the core, through the page's link. */
export async function ask<T>(page: Page, name: string, args?: unknown): Promise<T> {
  return (await page.evaluate(async ([n, a]) => window.arcazar?.query(n as never, a), [
    name,
    args,
  ] as const)) as T;
}

/** How many commands the core's history holds (undo and redo entries not counted). */
export async function commandCount(page: Page): Promise<number> {
  const history = await ask<{ kind: string }[]>(page, "history", { from: 1, limit: 1000 });
  return history.filter((e) => e.kind === "command").length;
}

/** The net number of commands in effect: commands, less undos, plus redos. */
export async function netCount(page: Page): Promise<number> {
  const history = await ask<{ kind: string }[]>(page, "history", { from: 1, limit: 1000 });
  let n = 0;
  for (const e of history)
    n += e.kind === "command" || e.kind === "redo" ? 1 : e.kind === "undo" ? -1 : 0;
  return n;
}

/** Where the point (x, y) of the site's grid is on the page, in CSS pixels. */
export async function screenOf(
  page: Page,
  at: [number, number],
): Promise<{ x: number; y: number }> {
  const p = await page.evaluate(([x, y]) => window.arcazar?.plan?.toScreen(x, y), at);
  if (p === undefined) throw new Error("the plan window has no test hook");
  return p;
}

/** Pixels per metre in the plan window now. */
export async function pixelsPerMetre(page: Page): Promise<number> {
  const ppm = await page.evaluate(() => window.arcazar?.plan?.camera().ppm);
  if (ppm === undefined) throw new Error("the plan window has no test hook");
  return ppm;
}

/** The middle of an element on the page. */
export async function middleOf(page: Page, selector: string): Promise<{ x: number; y: number }> {
  const box = await page.locator(selector).boundingBox();
  if (box === null) throw new Error(`${selector} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Presses the mouse at `from`, moves it to `to` in steps, and lets go: one gesture. */
export async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

/** Clicks the plan at a point of the site's grid. */
export async function clickAt(page: Page, at: [number, number]): Promise<void> {
  const p = await screenOf(page, at);
  await page.mouse.click(p.x, p.y);
}

/** Arms a tool of the Concept tab by its name. */
export async function useTool(page: Page, name: string): Promise<void> {
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await page.locator('[data-bar="tools"]').getByRole("button", { name, exact: true }).click();
}

/** The selected object's identity, once something is selected (a placed object is selected
 * when the core has added it). */
export async function selected(page: Page, other?: string): Promise<string> {
  await expect
    .poll(
      async () => {
        const id = await page.evaluate(() => window.arcazar?.selection());
        return typeof id === "string" && id !== other;
      },
      { message: other === undefined ? "nothing is selected" : "the selection did not change" },
    )
    .toBe(true);
  const id = await page.evaluate(() => window.arcazar?.selection());
  if (typeof id !== "string") throw new Error("nothing is selected");
  return id;
}

/** Switches the plan's annotations on, which a person has off at first (B0.21). */
export async function annotate(page: Page): Promise<void> {
  const button = page
    .getByRole("toolbar", { name: "Plan view controls" })
    .getByRole("button", { name: "Annotations", exact: true });
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** The area an annotation shows for an object. */
export function label(page: Page, id: string) {
  return page.locator(`[data-plan] [data-label-for="${id}"]`);
}

/** A value shown in the Properties panel, by its label. */
export function property(page: Page, name: string) {
  return page.locator('[data-panel="properties"]').getByLabel(name, { exact: true });
}

/** A number as the shared format shows it: grouped in threes, this many decimals. Written here
 * independently of `src/format.ts`. */
export function shown(value: number, decimals: number): string {
  return new Intl.NumberFormat("en-GB", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Shows the Properties panel, the left dock's third tab (D-121 item 4), from the Properties
 * panel button when it is not showing. */
export async function showProperties(page: Page): Promise<void> {
  const button = page.getByRole("button", { name: "Properties panel" });
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  await page.locator('[data-panel="properties"]').waitFor();
}

/** Opens Figures from its panel button when it is closed, as it is at first (D-125 item 3). */
export async function showFigures(page: Page): Promise<void> {
  const button = page.getByRole("button", { name: "Figures panel" });
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  await page.locator('[data-panel="figures"]').waitFor();
}

/** The figures the Figures panel shows, and the same five from the core's own `site_totals`. */
export async function expectFiguresEqualCore(page: Page): Promise<void> {
  await showFigures(page);
  const t = await ask<Record<string, number>>(page, "site_totals");
  const expected: [string, string][] = [
    ["plot_area", `${shown(t.plot_area ?? 0, 2)} m²`],
    ["footprint_area", `${shown(t.footprint_area ?? 0, 2)} m²`],
    ["built_up_area", `${shown(t.built_up_area ?? 0, 2)} m²`],
    ["ground_coverage", shown(t.ground_coverage ?? 0, 2)],
    ["far_achieved", shown(t.far_achieved ?? 0, 2)],
  ];
  for (const [name, text] of expected) {
    await expect(page.locator(`[data-figure="${name}"]`), name).toHaveText(text);
  }
}

/**
 * A block made on screen (B0.18): Concept > Box with the size typed in its options, a click on the
 * plan at `at` (the box's centre), Floors typed in Properties, then Concept > Promote to > Block.
 * Nothing reaches past the screen but the named reads. Returns the block's identity.
 */
export async function blockOnScreen(
  page: Page,
  at: [number, number],
  floors: number,
  size?: { width: string; depth: string },
): Promise<string> {
  await useTool(page, "Box");
  if (size !== undefined)
    for (const [name, value] of [
      ["Width", size.width],
      ["Depth", size.depth],
    ] as const) {
      const field = page.locator("[data-plan] .plan-options").getByLabel(name, { exact: true });
      await field.fill(value);
      await field.press("Enter");
    }
  await clickAt(page, at);
  const id = await selected(page);
  await showProperties(page);
  const field = property(page, "Floors");
  await field.fill(String(floors));
  await field.press("Enter");
  await expect
    .poll(async () => {
      const o = await ask<{ parameters: { shape?: Record<string, { floors?: number | null }> } }>(
        page,
        "object",
        { id },
      );
      return Object.values(o.parameters.shape ?? {})[0]?.floors;
    })
    .toBe(floors);
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  const promote = page.locator('[data-bar="tools"] [data-control="concept.promote-to.block"]');
  if ((await promote.count()) === 0) {
    await page.getByRole("button", { name: "All Promote to tools" }).click();
    await page.getByRole("dialog").locator('[data-control="concept.promote-to.block"]').click();
  } else {
    await promote.click();
  }
  await expect
    .poll(async () => (await ask<{ kind: string }>(page, "object", { id })).kind)
    .toBe("block");
  await drawn(page);
  return id;
}

/** A block's levels as the core holds them, lowest first: identity and name. */
export async function levelsOf(page: Page, block: string): Promise<{ id: string; name: string }[]> {
  const children = await ask<{ id: string; kind: string }[]>(page, "children", { id: block });
  const out: { id: string; name: string; elevation: number }[] = [];
  for (const c of children.filter((x) => x.kind === "level")) {
    const o = await ask<{ parameters: { name: string; elevation: number } }>(page, "object", {
      id: c.id,
    });
    out.push({ id: c.id, name: o.parameters.name, elevation: o.parameters.elevation });
  }
  return out.sort((a, b) => a.elevation - b.elevation).map(({ id, name }) => ({ id, name }));
}
