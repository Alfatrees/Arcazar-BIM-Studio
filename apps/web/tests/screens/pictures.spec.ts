/**
 * B0.23 check V16 (R16): each of the thirteen sets against its approved picture, dark and light, and
 * one planted change that must fail. The approved pictures are in `tests/pictures/linux`: letters
 * are drawn differently by each kind of machine, so they are judged on GitHub's (`just pictures`).
 * A wanted change of a screen: take the new picture from the run's "pictures" artifact, look at
 * it beside its drawing in `docs/design/screens`, and commit it.
 */
import { expect, test, type Page } from "@playwright/test";
import { blockOnScreen, openPrepared, property } from "../canvas.js";
import { attachSheet } from "../rule-sheet.js";
import { inStep, newPerson, signIn, signInByScreen, signInPage } from "../session.js";
import { useSiteTool } from "../site.js";

test.use({ viewport: { width: 1440, height: 900 } });

// Light first: a page opens dark, and a change of theme draws every letter afresh.
const THEMES = ["light", "dark"] as const;
const ai = (page: Page) => page.locator('[data-panel="ai"]');
const rules = (page: Page) => page.locator('[data-panel="rules"]');

/** The screen as it stands, in both themes, each chosen in the Theme menu where there is one. What
 * changes from day to day is covered. */
async function pictures(page: Page, set: string): Promise<void> {
  const menu = page.locator('[data-control="top-bar.top-bar.theme"]');
  for (const theme of THEMES) {
    const name = theme === "dark" ? "Dark" : "Light";
    if ((await menu.count()) > 0) {
      await menu.click();
      await page.getByRole("menu", { name: "Theme" }).getByText(name, { exact: true }).click();
    } else
      await page.evaluate((t) => {
        document.documentElement.dataset.theme = t;
      }, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.mouse.move(720, 2);
    // The cover is as wide as the words under it, and "10:46 PM" is wider than "9:46 PM": every
    // time is written as the one the pictures were approved with.
    await page.locator("[data-varies]").evaluateAll((all) => {
      const time = /[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2}(\s[AP]M)/;
      for (const e of all)
        for (const n of e.childNodes)
          if (n instanceof Text) n.data = n.data.replace(time, "Dec 24, 2026, 9:46$1");
    });
    await expect.soft(page).toHaveScreenshot(`${set}-${theme}.png`, {
      mask: [page.locator("[data-varies]")],
    });
  }
}

test("V16: sign-in, projects and the standard parts", async ({ page, request }) => {
  // The approved pictures are of the earlier screen: chosen once, it stays after signing out.
  await signInByScreen(page, newPerson());
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await pictures(page, "10-sign-in");
  await signInPage(page, await signIn(request, newPerson()));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Create project" })).toBeVisible();
  await pictures(page, "10-projects");
  await page.goto("/gallery.html");
  for (const theme of THEMES) {
    await expect
      .soft(page.locator(`[data-gallery-theme="${theme}"]`))
      .toHaveScreenshot(`11-standard-parts-${theme}.png`);
  }
});

test("V16: the workspace, the plot entry, and a planted change", async ({ page }) => {
  await openPrepared(page, "block");
  await pictures(page, "01-workspace");
  // Planted: one panel two pixels lower. The approved picture must refuse it.
  await page.addStyleTag({ content: '[data-panel="ai"] { top: 2px; }' });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await expect(page).not.toHaveScreenshot("01-workspace-dark.png");
  // Planted: the same panel back in its place, a little lighter (#222222 to #2a2a2a).
  await page.addStyleTag({
    content: '[data-panel="ai"] { top: 0 !important; background: #2a2a2a !important; }',
  });
  await expect(page).not.toHaveScreenshot("01-workspace-dark.png");
  await openPrepared(page, "plot");
  await useSiteTool(page, "Sides and angles");
  await pictures(page, "02-plot-entry");
});

test("V16: the edges and the rules, with a limit broken", async ({ page }) => {
  await openPrepared(page, "plot");
  await attachSheet(page);
  await rules(page).getByText("Plot edges").scrollIntoViewIfNeeded();
  await pictures(page, "03-edges");
  await blockOnScreen(page, [15, 20], 2, { width: "20", depth: "20" });
  await property(page, "Floors").fill("7");
  await property(page, "Floors").press("Enter");
  await inStep(page);
  await expect(rules(page)).toContainText("Over the limit");
  await rules(page).getByRole("heading", { name: "Limits" }).scrollIntoViewIfNeeded();
  await pictures(page, "04-rules");
});

test("V16: the agents' work, their options side by side, and the team", async ({ page }) => {
  test.setTimeout(180_000);
  await openPrepared(page, "plot");
  await attachSheet(page);
  await ai(page).getByRole("button", { name: "Massing options" }).click();
  await ai(page).getByRole("button", { name: "Make the options" }).click();
  await expect(ai(page).locator("[data-run]")).toHaveAttribute("data-state", "waiting", {
    timeout: 120_000,
  });
  await expect(ai(page).locator("svg polygon").first()).toBeVisible();
  await pictures(page, "05-ai-panel");
  await ai(page).getByRole("button", { name: "Compare side by side" }).click();
  const compare = page.locator('[data-panel="compare"]');
  await expect(compare.locator('svg[role="img"]')).toHaveCount(2);
  await pictures(page, "06-option-comparison");
  await ai(page).getByRole("tab", { name: "Team" }).click();
  await expect(ai(page).getByRole("list", { name: "Agents" })).toContainText("Quality checker");
  await pictures(page, "07-team");
});

test("V16: the programme and the reports", async ({ page }) => {
  test.setTimeout(120_000);
  await openPrepared(page, "grid-rooms");
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await page.getByRole("button", { name: "All Program tools" }).click();
  await page.getByRole("dialog").locator('[data-control="concept.program.area-schedule"]').click();
  const programme = page.locator('[data-panel="programme"]');
  await programme.getByLabel("Template").selectOption("house-3bed");
  await programme.getByRole("button", { name: "Use template" }).click();
  await expect(programme.locator('[data-total="carpet"]')).toHaveText("169.20 m²");
  await programme.getByRole("tab", { name: "Room list" }).click();
  await inStep(page);
  await pictures(page, "08-programme");
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await attachSheet(page);
  await page.getByRole("tab", { name: "Analyze", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="analyze.analyze.report"]').click();
  const reports = page.locator('[data-panel="reports"]');
  await reports.getByRole("button", { name: "Make report" }).click();
  await expect(reports.locator("[data-report]")).toHaveAttribute("data-state", "done", {
    timeout: 60_000,
  });
  // The cover is as wide as the time it hides, and "9:05" is shorter than "10:36": one width, so
  // that the hour of the run decides nothing.
  await reports.locator("[data-varies]").evaluate((e: HTMLElement) => {
    Object.assign(e.style, { width: "130.5px", overflow: "hidden", whiteSpace: "nowrap" });
  });
  await pictures(page, "09-reports");
});

test("V16: the issues, and what is missing before the design is handed in", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const who = await signIn(request, newPerson());
  await signInPage(page, who);
  // B0.9: a wrong total in the elements table and a changed value of the bye-law.
  const answer = await request.post("/dev/planted", {
    headers: who.headers,
    data: { faults: [12, 9] },
    timeout: 90_000,
  });
  const { project } = (await answer.json()) as { project: string };
  await page.goto(`/projects/${project}`);
  await page.locator("[data-plan][data-ready]").waitFor();
  await page.locator('[data-control="top-bar.top-bar.issues"]').click();
  const issues = page.locator('[data-panel="issues"]');
  await issues.getByRole("button", { name: "Look now" }).click();
  await issues.getByRole("button", { name: /^The elements table/ }).click({ timeout: 30_000 });
  await issues.getByRole("button", { name: "Fix and report" }).click();
  await expect(issues.getByRole("button", { name: "Keep" })).toBeVisible({ timeout: 30_000 });
  await pictures(page, "12-issues");
  await issues.getByRole("tab", { name: "Ready to submit" }).click();
  await expect(issues.locator('[data-ready="broken"]')).toBeVisible();
  await pictures(page, "13-ready-to-submit");
});
