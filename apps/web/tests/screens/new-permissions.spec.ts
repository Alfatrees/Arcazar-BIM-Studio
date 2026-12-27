/**
 * B0.29 step 2 (R10): the table of agents and tools in the settings. A tick is saved as a new
 * version of the agent; what is never given shows a lock that says why.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openPrepared } from "../canvas.js";
import { linkReady } from "../session.js";
import { SCREENS, toNewScreen } from "../workspace.js";

const SIZES = [
  { width: 1440, height: 900, touch: false },
  { width: 1024, height: 768, touch: false },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true },
];
const body = (page: Page) => page.locator(".settings-body");
const TITLE = "Tools and permissions";

async function open(page: Page, narrow = false) {
  if (narrow) await page.getByRole("button", { name: /^Settings page: / }).click();
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: TITLE, exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await expect(body(page).getByRole("checkbox").first()).toBeVisible();
}
async function settings(page: Page) {
  await openPrepared(page, "plot");
  await toNewScreen(page);
  await linkReady(page);
  await page.getByRole("button", { name: "AI settings" }).click();
}

test("a tick is saved and stays, and a lock says why", async ({ page }) => {
  await settings(page);
  await open(page);
  const tick = body(page).getByRole("checkbox", { name: "Rule adviser: Reading the layers" });
  await expect(tick).not.toBeChecked();
  await tick.click();
  await expect(body(page).getByRole("status")).toContainText(
    "Rule adviser may now use: Reading the layers.",
  );
  await expect(tick).toBeChecked();
  await page.reload();
  await open(page);
  await expect(tick).toBeChecked();
  await tick.click();
  await expect(body(page).getByRole("status")).toContainText("Rule adviser no longer uses");
  await expect(tick).not.toBeChecked();

  await body(page)
    .getByRole("button", { name: /^Never: only a person/ })
    .click();
  const never = body(page).locator('[data-tool="rules.confirm"]');
  await expect(never.getByRole("checkbox")).toHaveCount(0);
  await expect(never).toContainText("Confirming a bye-law value");
  await never.getByRole("img", { name: "Rule adviser: Confirming a bye-law value" }).hover();
  await expect(page.getByRole("tooltip")).toContainText("Only a person decides this.");
});

test("a version written elsewhere is not overwritten", async ({ page }) => {
  await settings(page);
  // The agent's own workspace, in a second tab.
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: "Agents", exact: true })
    .click();
  await expect(page).toHaveURL(/\/projects\/[^/]+\/agents$/);
  const other = await page.context().newPage();
  await other.goto(page.url());
  await page.goBack();
  await open(page);

  const agents = other.getByRole("navigation", { name: "Agents" });
  await agents.getByRole("button", { name: "Rule adviser", exact: true }).click();
  const space = other.locator("main.agent-space");
  await expect(space.getByRole("heading", { level: 1, name: "Rule adviser" })).toBeVisible();
  await space.getByLabel("Steps at most").fill("5");
  await space.getByRole("button", { name: "Save as version 2", exact: true }).click();
  await expect(other.locator("[data-save-bar]")).toContainText("Version 2 is in use");

  const tick = body(page).getByRole("checkbox", { name: "Rule adviser: Reading the layers" });
  await tick.click();
  await expect(body(page).getByRole("alert")).toBeVisible();
  await expect(tick).not.toBeChecked();
  // The table was read again: the next press counts, and keeps what the other tab wrote.
  await tick.click();
  await expect(tick).toBeChecked();
  await other.reload();
  await agents.getByRole("button", { name: "Rule adviser", exact: true }).click();
  await expect(space.getByLabel("Steps at most")).toHaveValue("5");
  await expect(other.locator("[data-save-bar]")).toContainText("Version 3 is in use");
});

test("no row moves when a tick is saved, and quick ticks are all kept", async ({ page }) => {
  await settings(page);
  await open(page);
  const tick = (tool: string) =>
    body(page).getByRole("checkbox", { name: `Rule adviser: ${tool}`, exact: true });
  const names = ["Reading the site's figures", "Reading the history", "Looking at the site"];
  const before = await tick(names[2] ?? "").boundingBox();
  // One straight after the other, none waiting for the one before it.
  for (const name of names) await tick(name).click();
  for (const name of names) await expect(tick(name)).toBeChecked();
  await expect(body(page).getByRole("status")).toContainText("may now use: Looking at the site.");
  expect(await tick(names[2] ?? "").boundingBox()).toEqual(before);
  await page.reload();
  await open(page);
  for (const name of names) await expect(tick(name)).toBeChecked();
});

test("by keyboard: one stop for a group, arrows inside it, and the place is kept", async ({
  page,
}) => {
  await settings(page);
  await open(page);
  const grid = body(page).getByRole("grid", { name: "Read" });
  const cell = (agent: string, tool: string) =>
    grid.getByLabel(`${agent}: ${tool}`, { exact: true });
  await body(page).getByRole("button", { name: /^Read/ }).focus();
  await page.keyboard.press("Tab");
  const first = cell("Brief reader", "Looking at an element");
  await expect(first).toBeFocused();
  await page.keyboard.press("Space");
  await expect(body(page).getByRole("status")).toContainText("Brief reader may now use");
  await expect(first).toBeChecked();
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(cell("Quality checker", "Looking at an element")).toBeFocused();
  await expect(page.getByRole("tooltip")).toContainText("A checker is a part of the program");
  await page.keyboard.press("ArrowDown");
  await expect(cell("Quality checker", "Looking at the elements")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(body(page).getByRole("button", { name: /^Propose a change/ })).toBeFocused();
});

test("a table that cannot be read is asked for again", async ({ page }) => {
  await settings(page);
  await page.route("**/agents?table=true", (route) => route.abort());
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: TITLE, exact: true })
    .click();
  await expect(body(page).getByRole("alert")).toBeVisible();
  await page.unroute("**/agents?table=true");
  await body(page).getByRole("button", { name: "Try again" }).click();
  await expect(body(page).getByRole("grid", { name: "Read" })).toBeVisible();
  await expect(body(page).getByRole("alert")).toHaveCount(0);
});

for (const { width, height, touch } of SIZES) {
  test.describe(`at ${String(width)} by ${String(height)}`, () => {
    test.use({ hasTouch: touch, isMobile: touch, viewport: { width, height } });
    test("the table fits and can be read", async ({ page }) => {
      await settings(page);
      await page.setViewportSize({ width, height });
      const narrow = width < 1024;
      // Nine agents side by side need 1380 pixels.
      const one = width < 1380;
      await open(page, narrow);
      if (one)
        await body(page)
          .getByRole("combobox", { name: "Agent", exact: true })
          .selectOption("rule-adviser");
      await expect(
        body(page).getByRole("checkbox", { name: "Rule adviser: Reading the layers" }),
      ).toBeVisible();
      await page.screenshot({ path: `${SCREENS}/new-permissions-${String(width)}.png` });
      if (one) {
        await body(page)
          .getByRole("button", { name: /^Never: only a person/ })
          .click();
        await expect(body(page).locator('[data-tool="rules.confirm"]')).toContainText(
          "Only a person decides this.",
        );
      } else {
        // No name of an agent is broken inside a word, and the names stay in sight.
        const names = body(page).getByRole("grid", { name: "Read" }).getByRole("columnheader");
        const lines = await names.evaluateAll((all) =>
          all.map((e) => {
            const range = document.createRange();
            range.selectNodeContents(e);
            return [
              new Set([...range.getClientRects()].map((r) => r.top)).size,
              e.textContent.split(" ").length,
            ];
          }),
        );
        for (const [seen = 0, words = 0] of lines) expect(seen).toBeLessThanOrEqual(words);
        await body(page).locator('[data-tool="layers"]').scrollIntoViewIfNeeded();
        await expect(names.nth(1)).toBeInViewport({ ratio: 1 });
      }
      const cut = await body(page)
        .locator("th, td, h1, p, button")
        .evaluateAll((all) =>
          all
            .filter(
              (e) =>
                e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth,
            )
            .map((e) => e.textContent),
        );
      expect(cut).toEqual([]);
      const seen = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(seen.violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" "))])).toEqual(
        [],
      );
    });
  });
}
