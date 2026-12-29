/**
 * What a fresh reader of the close of B0 missed in older tests (B0.26 part 9), on the new screen:
 * B0.6 V29 and B0.9 V25, a box drawn and moved while the panel Rules or Issues does not work, and
 * B0.9 V13, the words shown while the self-audit looks and while a repair is worked out. B0.28 V1
 * with a plot of five sides, three levels and two sections, and B0.24 V21, the views by touch.
 */
import { expect, test, type Page } from "@playwright/test";
import type { View } from "../../src/state/generated/core-api.js";
import { ask, clickAt, drag, openPrepared, screenOf } from "../canvas.js";
import {
  box,
  drawBox,
  gained,
  lastArgs,
  names,
  openNew,
  panel,
  parameters,
  press,
  type,
} from "../new-screen.js";
import { signIn, signInPage } from "../session.js";
import { keepInside } from "../site.js";
import { SCREENS, toNewScreen } from "../workspace.js";

const ISSUES = "**/api/v1/projects/*/issues";
const ready = (page: Page) => page.locator("[data-plan][data-ready]").waitFor();

/** The page loaded again with a part made to throw, or with none. */
async function withFault(page: Page, part: string): Promise<void> {
  await page.evaluate((p) => {
    sessionStorage.setItem("arcazar.plant", p);
  }, part);
  await page.reload();
  await ready(page);
}

/** Opens a panel of the left edge, unless it stands open. */
async function open(page: Page, name: string): Promise<void> {
  if (
    (await panel(page)
      .getAttribute("aria-label")
      .catch(() => null)) !== name
  ) {
    await box(page, name).click();
  }
  await expect(panel(page)).toHaveAttribute("aria-label", name);
}

/** The chosen box dragged by 3 m along x: one change, and the core holds the new place. */
async function moveBox(page: Page, id: string, from: number): Promise<void> {
  const before = await names(page);
  await press(page, "home.modify.move");
  await expect(page.locator("[data-plan]").first()).toHaveAttribute("data-tool", "move");
  await drag(page, await screenOf(page, [from, 20]), await screenOf(page, [from + 3, 20]));
  await gained(page, before, "object.transform");
  expect(await lastArgs(page)).toMatchObject({ id, move: [3, 0] });
  await press(page, "home.select.select");
}

test("B0.6 V29: with Rules broken a box is drawn and moved, and other panels work", async ({
  page,
}) => {
  await openNew(page, "plot");
  await withFault(page, "web.rules.panel");
  await open(page, "Rules");
  const fault = panel(page).locator('[data-fault="web.rules.failed"]');
  await expect(fault).toContainText("This panel stopped working");
  await expect(fault.getByRole("button", { name: /Report/ })).toBeVisible();

  const id = await drawBox(page);
  await moveBox(page, id, 15);
  await expect(fault).toBeVisible();
  await open(page, "Site");
  await expect(panel(page).getByLabel("Side A: road width")).toBeVisible();
});

test("B0.9 V25: with Issues broken, unanswered or off, a box is drawn and moved", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openNew(page, "plot");
  await withFault(page, "web.issues.panel");
  await open(page, "Issues");
  await expect(panel(page).locator('[data-fault="web.issues.panel_failed"]')).toBeVisible();
  const id = await drawBox(page);
  await moveBox(page, id, 15);
  await open(page, "Rules");

  await page.route(ISSUES, (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: "server.audit.unavailable", message: "The store does not answer." } },
    }),
  );
  await withFault(page, "");
  await open(page, "Issues");
  await expect(panel(page).locator('[data-fault="web.issues.unavailable"]')).toBeVisible();
  await choose(page, 18);
  await moveBox(page, id, 18);
  await page.unroute(ISSUES);
});

/** Chooses the box whose centre is at x on the plan, as a person does. */
async function choose(page: Page, x: number): Promise<void> {
  const at = await screenOf(page, [x, 20]);
  await page.mouse.click(at.x, at.y);
  await expect(page.locator("[data-plan] [data-handle]").first()).toBeAttached();
}

test("B0.9 V13: the words while the self-audit looks and while a repair is worked out", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const who = await signIn(page.request);
  await signInPage(page, who);
  await page.goto("/settings");
  await page.getByRole("checkbox", { name: "Use the new screen" }).check();
  // The total of the elements table is wrong; it is found and can be repaired.
  const answer = await page.request.post("/dev/planted", {
    headers: who.headers,
    data: { faults: [9] },
    timeout: 90_000,
  });
  expect(answer.status(), await answer.text()).toBe(200);
  // The server's own answers. The first that holds the awaited state stands until it is let go,
  // since the work itself is often over before the page asks again.
  type List = { audit: { last: { state: string } | null }; issues: { state: string }[] };
  let awaited: ((list: List) => boolean) | null = null;
  let held: List | null = null;
  await page.route(ISSUES, async (route) => {
    if (held !== null) return route.fulfill({ json: held });
    let response = await route.fetch();
    // While a state is awaited, the server is asked again until it stands there.
    for (let i = 0; awaited !== null && i < 200; i++) {
      const list = (await response.json()) as List;
      if (awaited(list)) {
        held = list;
        break;
      }
      await new Promise((done) => setTimeout(done, 50));
      response = await route.fetch();
    }
    return route.fulfill({ response });
  });
  const letGo = () => {
    awaited = null;
    held = null;
  };
  await page.goto(`/projects/${((await answer.json()) as { project: string }).project}`);
  await ready(page);
  await open(page, "Issues");

  awaited = (list) => list.audit.last?.state === "running";
  await panel(page).getByRole("button", { name: "Look now", exact: true }).click();
  await expect(panel(page).locator('[data-audit="running"]')).toHaveText("Looking now", {
    timeout: 20_000,
  });
  letGo();
  await expect(panel(page).locator("[data-audit]")).toHaveText(/^Looked at /, { timeout: 40_000 });

  const row = panel(page)
    .getByRole("list", { name: "Open issues" })
    .getByRole("button", { name: /elements table/ });
  await row.click();
  const one = panel(page).locator("[data-issue]");
  const before = await ask<unknown>(page, "site_totals");
  awaited = (list) => list.issues.some((i) => i.state === "fixing");
  await one.getByRole("button", { name: "Fix and report", exact: true }).click();
  await expect(one).toHaveAttribute("data-state", "fixing", { timeout: 20_000 });
  await expect(one).toContainText("Working out a repair. Nothing has changed yet.");
  await page.screenshot({ path: `${SCREENS}/new-issues-progress.png` });
  expect(await ask<unknown>(page, "site_totals")).toEqual(before);
  letGo();
  await expect(one).toHaveAttribute("data-state", "proposed", { timeout: 40_000 });
});

const viewButton = (page: Page) => page.getByRole("button", { name: /^View: / });
const entry = (page: Page, name: string) => page.locator(`.menu [data-choice="${name}"]`);
const views = (page: Page) => ask<View[]>(page, "views");

test("B0.28 V1: three levels, five sides and two sections, each listed once and opened", async ({
  page,
}) => {
  test.setTimeout(150_000);
  // The front of this plot bends by 4.5 degrees: one side, until a person makes two of it.
  await openNew(page, "bent-front");
  await open(page, "Site");
  await panel(page).getByRole("button", { name: "Split here" }).click();
  await expect(panel(page).locator("[data-side]")).toHaveCount(5);
  await drawBox(page);
  let before = await names(page);
  await type(parameters(page).getByLabel("Floors", { exact: true }), "3");
  await gained(page, before, "object.set_parameter");
  // An element of three floors has three levels.
  before = await names(page);
  await press(page, "concept.promote-to.block");
  await gained(page, before, "sketch.promote");
  for (const [n, y] of [18, 22].entries()) {
    await viewButton(page).click();
    await entry(page, "section").click();
    await entry(page, "draw-section").click();
    await expect(page.locator("[data-plan]").first()).toHaveAttribute("data-tool", "section");
    await clickAt(page, [6, y]);
    await clickAt(page, [24, y]);
    await expect
      .poll(async () => (await views(page)).filter((v) => v.kind === "section").length)
      .toBe(n + 1);
  }
  const all = await views(page);
  const count = (kind: string) => all.filter((v) => v.kind === kind).length;
  // The site and the three levels; a view from each of the five sides; the two sections.
  expect([count("plan"), count("elevation"), count("section")]).toEqual([4, 5, 2]);
  for (const [kind, list] of [
    ["elevation", "elevation"],
    ["section", "section"],
    ["plan", "plans"],
  ] as const) {
    const own = all.filter((v) => v.kind === kind);
    await viewButton(page).click();
    await entry(page, list).click();
    for (const v of own) await expect(entry(page, v.key)).toHaveCount(1);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    for (const v of own) {
      await viewButton(page).click();
      await entry(page, list).click();
      await entry(page, v.key).click();
      await expect(viewButton(page)).toHaveText(kind === "plan" ? "Plan" : v.name);
      if (kind !== "plan") {
        const drawn = page.locator(`[data-window="${kind}"] [data-drawing]`);
        await expect(drawn).toHaveAttribute("data-drawing", v.key);
        await expect(drawn).toHaveAttribute("data-ready", "");
      }
      await viewButton(page).click();
      await entry(page, list).click();
      await expect(page.locator('.menu [aria-checked="true"]')).toHaveText(v.name);
      await expect(page.locator('.menu [aria-checked="true"]')).toHaveCount(1);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
    }
  }
});

test.describe("by touch", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 820, height: 1180 } });
  test("B0.24 V21: the drop-down of views and the box of 3D by the finger", async ({ page }) => {
    await openPrepared(page, "block");
    await page.setViewportSize({ width: 820, height: 1180 });
    await toNewScreen(page);
    const shown = () =>
      page
        .locator("[data-window]")
        .evaluateAll((all) => all.map((w) => w.getAttribute("data-window")));
    await expect(viewButton(page)).toHaveText("Plan");
    await viewButton(page).tap();
    for (const row of await page.locator(".menu .menu-item").all()) {
      expect((await row.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    }
    await page.getByRole("menuitemradio", { name: "3D", exact: true }).tap();
    await expect(viewButton(page)).toHaveText("3D");
    await expect.poll(shown).toEqual(["3d"]);
    // A side of the box, through its list, on 44 px.
    await viewButton(page).tap();
    await entry(page, "look-from").tap();
    const right = entry(page, "right");
    expect((await right.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    await right.tap();
    await expect(page.locator('.view-box-face[aria-current="true"]')).toHaveAttribute(
      "data-face",
      "right",
    );
    await viewButton(page).tap();
    await entry(page, "elevation").tap();
    await entry(page, "elevation.north").tap();
    await expect(viewButton(page)).toHaveText("North elevation");
    await expect.poll(shown).toEqual(["elevation"]);
  });
});
