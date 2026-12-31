/**
 * B0.24 V16, B0.26 part 7: Issues on the new screen, with faults planted in a throw-away database
 * by the harness (`/dev/planted`, as `issues.spec.ts`), and the pages before a project: signing in
 * and out, the projects with a new one and its units, and a project that does not open.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ask } from "../canvas.js";
import { box, button, names, openFiles, openNew, panel } from "../new-screen.js";
import { linkReady, newPerson, signIn, signInPage } from "../session.js";
import { keepInside } from "../site.js";
import { SCREENS } from "../workspace.js";

const frame = (page: Page) => page.locator(".new-frame[data-shell-ready]");
const drawing = (page: Page) => page.locator("[data-plan][data-ready]");
const within = (at: Locator, name: string) => at.getByRole("button", { name, exact: true });

/** A signed-in person whose application opens on the new screen. */
async function person(page: Page) {
  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const who = await signIn(page.request);
  await signInPage(page, who);
  await page.goto("/settings");
  await page.getByRole("checkbox", { name: "Use the new screen" }).check();
  return who;
}
async function planted(page: Page, faults: number[]) {
  const who = await person(page);
  const answer = await page.request.post("/dev/planted", {
    headers: who.headers,
    data: { faults },
    timeout: 90_000,
  });
  expect(answer.status(), await answer.text()).toBe(200);
  const { project } = (await answer.json()) as { project: string };
  await page.goto(`/projects/${project}`);
}

test("an issue shown, repaired, refused and kept; the list to submit; the repairs", async ({
  page,
}) => {
  test.setTimeout(150_000);
  // Fault 12: a verified value of the bye-law changed; fault 9: a wrong total in the table.
  await planted(page, [12, 9]);
  await frame(page).waitFor();
  await drawing(page).waitFor();
  await box(page, "Issues").click();
  const p = panel(page);
  await within(p, "Look now").click();
  const rows = p.getByRole("list", { name: "Open issues" }).getByRole("listitem");
  await expect(rows).toHaveCount(2, { timeout: 30_000 });
  const one = p.locator("[data-issue]");

  await rows.filter({ hasText: "The elements table does not show" }).getByRole("button").click();
  await one.getByText("What happened").click();
  await expect(one.locator("details li").first()).toBeVisible();
  // A repair is worked out and refused: the issue stays. Worked out again, it is kept.
  await within(one, "Fix and report").click();
  await expect(one.locator("[data-repair-words]")).toBeVisible({ timeout: 30_000 });
  await within(one, "Refuse").click();
  await expect(one.locator("[data-repair-words]")).toHaveCount(0);
  await expect(one).not.toHaveAttribute("data-state", "fixed");
  await within(one, "Fix and report").click();
  await expect(one.locator("[data-repair-words]")).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: `${SCREENS}/new-issues-repair.png` });
  await within(one, "Keep").click();
  await expect(one).toHaveAttribute("data-state", "fixed", { timeout: 30_000 });

  await p.getByRole("tab", { name: "Repairs" }).click();
  await expect(p.locator('[data-repair-state="kept"]')).toHaveCount(1);
  await expect(p.locator('[data-repair-state="refused"]')).toHaveCount(1);
  await p.getByRole("tab", { name: "Ready to submit" }).click();
  await expect(p.locator("[data-ready]")).toHaveCount(3);
  await expect(p.locator("[data-ready] h3")).toHaveText(["Broken", "Missing", "Not checked"]);
  // The open issue, what the project lacks, and what the application does not check, each apart.
  const section = (name: string) => p.locator("[data-ready]").filter({ hasText: name });
  await expect(section("Broken").getByRole("listitem")).toHaveCount(1);
  await expect(section("Broken")).toContainText("A bye-law value is not as in the library");
  await expect(section("Missing").first()).toContainText("The feasibility report");
  await expect(section("Not checked")).toContainText("Fire safety certificate");
  // No roads and no use are given yet, so entries stand there, each with where it comes from.
  const entry = p.locator("[data-ready] li").first();
  await expect(entry).toBeVisible();
  await expect(entry.locator(".issues-quiet")).not.toBeEmpty();

  await p.getByRole("tab", { name: "Issues", exact: true }).click();
  await rows.first().getByRole("button").click();
  await within(one, "Dismiss").click();
  await one.getByLabel("Why is this no fault?").fill("Agreed with the client.");
  await within(one, "Dismiss it").click();
  await expect(one).toHaveAttribute("data-state", "dismissed");
  await within(one, "Open again").click();
  await expect(one).not.toHaveAttribute("data-state", "dismissed");
});

test("an issue of one element leads to it", async ({ page }) => {
  test.setTimeout(90_000);
  // Fault 5: a level left behind after its element was removed.
  await planted(page, [5]);
  await frame(page).waitFor();
  await drawing(page).waitFor();
  await box(page, "Issues").click();
  await within(panel(page), "Look now").click();
  await panel(page).locator("[data-issue-row]").first().click({ timeout: 30_000 });
  await within(panel(page).locator("[data-issue]"), "Show the element").click();
  await expect.poll(() => page.evaluate(() => window.arcazar?.selection())).toBeTruthy();
});

test("a design that does not open is opened as it was one change earlier", async ({ page }) => {
  test.setTimeout(120_000);
  await planted(page, [3]);
  const failed = page.locator('[data-page="failed"]');
  const row = failed.locator("[data-issue-row]").first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  await row.click();
  await within(failed, "Open the design as it was before").click();
  await expect(failed.locator("[data-leaving]")).toContainText("stays in the option you leave");
  await within(failed, "Open it").click();
  await frame(page).waitFor({ timeout: 30_000 });
  await drawing(page).waitFor({ timeout: 30_000 });
  // The base project's element: 20 by 20 m, before its width became zero.
  const a1 = await ask<{ values: { footprint_area: number } }>(page, "object", {
    id: "0193d0000000700080000000000000b1",
  });
  expect(a1.values.footprint_area).toBeCloseTo(400, 6);
});

test("a project whose answer is damaged says so, and opens on Try again", async ({ page }) => {
  await openNew(page, "block");
  const project = page.url();
  const state = "**/api/v1/projects/*/state*";
  await page.route(state, async (route) => {
    const answer = await route.fetch();
    const body = (await answer.json()) as Record<string, unknown>;
    await route.fulfill({ response: answer, json: { ...body, saved_state: { damaged: true } } });
  });
  await page.goto(project);
  const failed = page.locator('[data-page="failed"]');
  await expect(failed.getByRole("alert")).toContainText(/could not be opened/i);
  // From here the server's own answer, held until the button is pressed: the page also looks
  // again by itself.
  let press = () => {};
  const pressed = new Promise<void>((done) => {
    press = done;
  });
  await page.unrouteAll({ behavior: "wait" });
  await keepInside(page);
  await page.route(state, async (route) => {
    await pressed;
    await route.continue();
  });
  await within(failed, "Try again").click();
  press();
  await frame(page).waitFor();
  await linkReady(page);
  await expect(drawing(page)).toBeVisible();
});

test("signing in, a project made with its units, the lists, the bye-laws, signing out", async ({
  page,
}) => {
  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  const who = newPerson("ada");
  await page.getByLabel("Test person").fill(who);
  await button(page, "Sign in").click();
  await expect(page.getByText("You have no projects yet.")).toBeVisible();
  // A new person has the new screen without choosing it (D-207).
  await page.getByLabel("New project name").fill("House in feet");
  await page.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
  await button(page, "Create project").click();
  await frame(page).waitFor();
  await linkReady(page);
  await expect(page.locator(".project-name")).toHaveText("House in feet");
  // Its units are its own from the first change on.
  await expect(page.locator(".foot")).toContainText(/feet|ft/i);
  expect((await names(page)).length).toBeGreaterThan(0);

  await openFiles(page);
  await page.getByRole("menuitem", { name: /^All projects/ }).click();
  await expect(page.getByRole("link", { name: /House in feet/ })).toBeVisible();
  await button(page, "Bye-laws").click();
  await expect(page.locator('[data-page="byelaws"]')).toBeVisible();
  await page.goBack();
  await page.getByRole("link", { name: /House in feet/ }).click();
  await frame(page).waitFor();

  // Units in the settings lead to where they are chosen, and Account signs out.
  await button(page, "Settings, theme, help and account").click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  await page.locator('[data-control="settings.application.units-and-number-formats"]').click();
  await expect(page.locator(".settings-body")).toContainText(/unit/i);
  await page.locator('[data-control="settings.application.account"]').click();
  await expect(page.locator(".settings-body")).toContainText(who);
  await button(page, "Sign out").first().click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
});
