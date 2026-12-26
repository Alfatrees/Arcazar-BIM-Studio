/**
 * B0.27 step 5: the agents' workspaces (R9 to R11; checks V5 and V6), a page of their own as in
 * C2, opened from "Agents" in the chat. The figures of the limits are the server's settings:
 * 20 steps and 150,000 tokens at most.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openPrepared } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { linkReady } from "../session.js";
import { newTheme, SCREENS, toNewScreen } from "../workspace.js";

const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1280, height: 800, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];
const chat = (page: Page) => page.locator(".chat");
const body = (page: Page) => page.locator("main.agent-space");
const list = (page: Page) => page.getByRole("navigation", { name: "Agents" });
const bar = (page: Page) => page.locator("[data-save-bar]");
const press = (page: Page, name: string | RegExp) =>
  body(page).getByRole("button", { name, exact: true }).click();
const versions = (page: Page) => body(page).locator("[data-version]");

/** From the drawing to an agent's workspace, as a person goes. */
async function toAgent(page: Page, name: string) {
  const open = chat(page).getByRole("button", { name: "Open the chat" });
  if (await open.isVisible()) await open.click();
  await chat(page).getByRole("button", { name: "Agents", exact: true }).click();
  await chat(page)
    .getByRole("button", { name: new RegExp(`^${name}`) })
    .click();
  await chat(page).getByRole("button", { name: "Open its workspace" }).click();
  await expect(body(page).getByRole("heading", { level: 1, name })).toBeVisible();
}
async function opened(page: Page, name: string, sheet = false) {
  await openPrepared(page, "plot");
  if (sheet) await attachSheet(page);
  await toNewScreen(page);
  await linkReady(page);
  await toAgent(page, name);
}
async function choose(page: Page, name: string) {
  const pages = page.getByRole("button", { name: /^Agent: / });
  if (await pages.isVisible()) await pages.click();
  await list(page)
    .getByRole("button", { name: new RegExp(`^${name}(Changed)?$`) })
    .click();
  await expect(body(page).getByRole("heading", { level: 1, name })).toBeVisible();
}

test("V5: a change is saved as a version, and the way back leads to every one", async ({
  page,
}) => {
  await opened(page, "Rule adviser");
  const told = body(page).getByLabel("What it is told at the start of every task");
  const original = await told.inputValue();
  expect(original.length).toBeGreaterThan(20);
  await expect(bar(page)).toContainText("Version 1 is in use");
  await expect(versions(page)).toHaveCount(1);

  await told.fill("Say first which clause a limit rests on.");
  await body(page).getByLabel("A rule in your words").fill("Name the road first");
  await press(page, "Add the rule");
  // A second one is typed and not added: saving takes it along, so it is not lost.
  await body(page).getByLabel("A rule in your words").fill("Keep it to five lines");
  const tools = body(page).getByRole("group", { name: "May read" }).getByRole("checkbox");
  const ticked = body(page).getByRole("group", { name: "May read" }).locator("input:checked");
  const before = await ticked.count();
  await ticked.first().uncheck();
  expect(await tools.count()).toBeGreaterThan(before);
  await body(page).getByLabel("Steps at most").fill("6");
  await body(page).getByLabel("Tokens at most").fill("60,000");
  await expect(bar(page)).toContainText("Changed, not saved");
  await press(page, "Save as version 2");
  await expect(bar(page)).toContainText("Version 2 is in use");

  await page.reload();
  await expect(told).toHaveValue("Say first which clause a limit rests on.");
  await expect(body(page).locator("[data-rule]")).toHaveText([
    "Name the road first",
    "Keep it to five lines",
  ]);
  await expect(ticked).toHaveCount(before - 1);
  await expect(body(page).getByLabel("Steps at most")).toHaveValue("6");
  await expect(body(page).getByLabel("Tokens at most")).toHaveValue("60,000");
  await expect(versions(page)).toHaveCount(2);
  const second = versions(page).nth(0);
  await expect(second).toContainText("Version 2, in use");
  await expect(second).toContainText("Changed: instructions, your own rules, tools, steps, tokens");

  // The original can be read before it is taken again, and it comes back as a version of its own.
  await versions(page)
    .nth(1)
    .getByRole("button", { name: /^Version 1/ })
    .click();
  await expect(versions(page).nth(1)).toContainText(original.split("\n")[0] ?? original);
  await press(page, "Back to the original");
  await expect(bar(page)).toContainText("Version 3 is in use");
  await expect(told).toHaveValue(original);
  await expect(ticked).toHaveCount(before);
  await expect(body(page).locator("[data-rule]")).toHaveCount(0);
  await expect(versions(page).nth(0)).toContainText("Version 1 again");
  await versions(page)
    .nth(1)
    .getByRole("button", { name: /^Version 2/ })
    .click();
  await press(page, "Use version 2 again");
  await expect(bar(page)).toContainText("Version 4 is in use");
  await expect(told).toHaveValue("Say first which clause a limit rests on.");
});

test("V5: a limit above the highest is refused with the highest allowed", async ({ page }) => {
  await opened(page, "Rule adviser");
  await body(page).getByLabel("Steps at most").fill("21");
  await press(page, "Save as version 2");
  await expect(page.getByRole("alert")).toContainText("The highest allowed is 20 steps");
  await body(page).getByLabel("Steps at most").fill("many");
  await press(page, "Save as version 2");
  await expect(page.getByRole("alert")).toContainText("Write the steps as a whole number");
  await body(page).getByLabel("Steps at most").fill("20");
  await body(page).getByLabel("Tokens at most").fill("9,000,000");
  await press(page, "Save as version 2");
  await expect(page.getByRole("alert")).toContainText("The highest allowed is");
  await expect(versions(page)).toHaveCount(1);
  await press(page, "Leave the changes");
  await expect(bar(page)).toContainText("Version 1 is in use");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("what is typed waits while another agent or the drawing is looked at", async ({ page }) => {
  await opened(page, "Rule adviser");
  await body(page).getByLabel("Steps at most").fill("7");
  await choose(page, "Massing designer");
  await expect(bar(page)).toContainText("Version 1 is in use");
  await expect(list(page).locator('[data-agent="rule-adviser"]')).toContainText("Changed");
  await page.getByRole("link", { name: "Back to the drawing" }).click();
  await page.locator(".new-frame[data-shell-ready]").waitFor();
  await toAgent(page, "Rule adviser");
  await expect(body(page).getByLabel("Steps at most")).toHaveValue("7");
  await expect(bar(page)).toContainText("Changed, not saved");
});

test("who types while the application is still loading loses nothing", async ({ page }) => {
  await openPrepared(page, "plot");
  await toNewScreen(page);
  // The core comes late, as on a slow computer; when it is there the application draws itself anew.
  let arrive = () => {};
  const late = new Promise<void>((go) => (arrive = go));
  await page.route("**/*.wasm", async (route) => {
    await late;
    await route.continue();
  });
  let reads = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/agents/massing-designer/workspace")) reads += 1;
  });
  await page.goto(`${page.url()}/agents/massing-designer`);
  const steps = body(page).getByLabel("Steps at most");
  await steps.press("Control+a");
  const core = page.waitForResponse("**/*.wasm");
  arrive();
  await (await core).finished();
  await page.waitForTimeout(1_000);
  await expect(steps).toBeFocused();
  await page.keyboard.type("7");
  await expect(bar(page)).toContainText("Changed, not saved");
  expect(reads).toBe(1);
});

test("a change made in another window is never written over in silence", async ({ page }) => {
  await opened(page, "Rule adviser");
  const other = await page.context().newPage();
  await other.goto(page.url());
  await other.getByLabel("Steps at most").fill("5");
  await press(other, "Save as version 2");
  await expect(bar(other)).toContainText("Version 2 is in use");

  await body(page).getByLabel("Steps at most").fill("9");
  await press(page, "Save as version 2");
  await expect(bar(page)).toContainText("Version 2 was saved meanwhile");
  await expect(body(page).getByLabel("Steps at most")).toHaveValue("9");
  await press(page, "Save mine as version 3");
  await expect(bar(page)).toContainText("Version 3 is in use");
  await expect(versions(page)).toHaveCount(3);

  // The switch as well: it says so, reads again, and the next press counts.
  await other.reload();
  await other.getByLabel("Steps at most").fill("6");
  await press(other, "Save as version 4");
  await expect(bar(other)).toContainText("Version 4 is in use");
  const turn = list(page).getByRole("button", { name: /^Rule adviser: / });
  await turn.click();
  await expect(body(page).getByRole("alert")).toContainText("It is now at version 4");
  await expect(bar(page)).toContainText("Version 4 is in use");
  await expect(turn).toHaveAttribute("aria-pressed", "true");
  await turn.click();
  await expect(turn).toHaveAttribute("aria-pressed", "false");
});

test("V6: what is locked says so, and the checkers have nothing to change", async ({ page }) => {
  await opened(page, "Quality checker");
  await expect(body(page).getByRole("region", { name: "Locked for every agent" })).toContainText(
    "The wall between projects",
  );
  await expect(body(page).getByRole("textbox")).toHaveCount(0);
  await expect(bar(page)).toHaveCount(0);
  await expect(list(page).getByRole("button", { name: /^Quality checker: / })).toHaveCount(0);
  await choose(page, "Supervisor");
  await expect(body(page).getByLabel("What it is told at the start of every task")).toBeVisible();
  await expect(body(page).getByRole("checkbox")).toHaveCount(0);
  await expect(list(page).getByRole("button", { name: /^Supervisor: / })).toHaveCount(0);
  for (const locked of ["The wall between projects", "Your approval", "Figures from the core"])
    await expect(body(page).getByRole("region", { name: "Locked for every agent" })).toContainText(
      locked,
    );
});

test("an agent is switched off, and one is added and named anew", async ({ page }) => {
  await opened(page, "Rule adviser");
  await list(page).getByRole("button", { name: "Rule adviser: on" }).click();
  await expect(list(page).getByRole("button", { name: "Rule adviser: off" })).toBeVisible();
  await page.reload();
  await expect(list(page).getByRole("button", { name: "Rule adviser: off" })).toBeVisible();
  await list(page).getByRole("button", { name: "Rule adviser: off" }).click();
  await expect(list(page).getByRole("button", { name: "Rule adviser: on" })).toBeVisible();

  await list(page).getByRole("button", { name: "Add an agent" }).click();
  await list(page).getByLabel("Name").fill("Namer");
  await list(page).getByLabel("What it is for").fill("Gives rooms their names");
  await list(page).getByRole("button", { name: "Add it" }).click();
  await expect(body(page).getByRole("heading", { level: 1, name: "Namer" })).toBeVisible();
  // It begins with what only reads.
  const writes = body(page).getByRole("group", { name: "May change its own option" });
  await expect(writes.locator("input:checked")).toHaveCount(0);
  await body(page).getByLabel("Name", { exact: true }).fill("Room namer");
  await press(page, "Save as version 2");
  await expect(
    list(page)
      .getByRole("button", { name: /^Room namer/ })
      .first(),
  ).toBeVisible();
});

test("V5: a change is tried on an option of its own, and nothing of it is saved", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await opened(page, "Massing designer", true);
  await body(page).getByLabel("A rule in your words").fill("As much garden as possible");
  await press(page, "Add the rule");
  await body(page).getByLabel("A request to try it with").fill("One element of four floors");
  await press(page, "Try it");
  const trial = body(page).locator("[data-trial]");
  await expect(trial).toHaveAttribute("data-trial", "waiting", { timeout: 120_000 });
  await expect(versions(page)).toHaveCount(1);
  await expect(bar(page)).toContainText("Changed, not saved");
  await press(page, "See it on the drawing");
  const run = chat(page).locator("[data-run]");
  await expect(run).toHaveAttribute("data-state", "waiting", { timeout: 60_000 });
  await expect(run).toContainText("A try of Massing designer");
  await chat(page).getByRole("button", { name: "Discard all" }).click();
  await expect(run).toHaveAttribute("data-state", "discarded");
});

for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });

    test("the page is whole, light and dark", async ({ page }) => {
      test.setTimeout(120_000);
      await openPrepared(page, "plot");
      await toNewScreen(page);
      await page.setViewportSize({ width, height });
      const project = page.url();
      for (const theme of ["Light", "Dark"] as const) {
        await newTheme(page, theme);
        await page.goto(`${project}/agents/massing-designer`);
        await body(page).getByLabel("Steps at most").fill("7");
        await expect(bar(page)).toContainText("Changed, not saved");
        // Nothing is wider than the page, the save bar is in sight, and what is touched is large.
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await expect(bar(page)).toBeInViewport({ ratio: 1 });
        if (touch) {
          const small = await page
            .locator(".agents-page :is(button, textarea, input:not([type=checkbox]), .check)")
            .evaluateAll((all) =>
              all
                .filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 43.5)
                .map((e) => e.textContent),
            );
          expect(small).toEqual([]);
        }
        const seen = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
        expect(seen.violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" "))])).toEqual(
          [],
        );
        const at = `${SCREENS}/agents-page-${String(width)}-${theme}`;
        await page.screenshot({ path: `${at}-top.png` });
        await body(page).locator("[data-version]").first().scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${at}-end.png` });
        await page.goto(project);
        await page.locator(".new-frame[data-shell-ready]").waitFor();
      }
    });
  });
}
