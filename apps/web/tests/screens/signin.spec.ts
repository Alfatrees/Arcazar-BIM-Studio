/**
 * B0.5 check V1 (R1): a person signs in, sees only their own projects, creates one and opens it.
 * Another account's project never appears, not even by typing its address: the server's refusal
 * is shown in plain words.
 */
import { expect, test, type Page } from "@playwright/test";
import { createProject, newPerson, signIn, toEarlierScreen } from "../session.js";

async function signInByScreen(page: Page, person: string) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByLabel("Test person").fill(person);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
  await toEarlierScreen(page);
  await page.goto("/");
}

test("V1: each person sees only their own projects, even by typed address", async ({
  browser,
  request,
}) => {
  // Account 2 already has a project.
  const other = await signIn(request, newPerson("bo"));
  const otherProject = await createProject(request, other, "B1 of account two");

  const page = await (await browser.newContext()).newPage();
  const ada = newPerson("ada");
  await signInByScreen(page, ada);
  await expect(page.getByText("You have no projects yet.")).toBeVisible();

  await page.getByLabel("New project name").fill("A1 of account one");
  await page.getByRole("button", { name: "Create project" }).click();
  // Creating a project opens it (B0.18 R18); back on the projects page it is listed.
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await page.goto("/");
  const row = page.getByRole("link", { name: /A1 of account one/ });
  await expect(row).toBeVisible();
  await expect(page.getByText("B1 of account two")).toHaveCount(0);

  await row.click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f]{32}$/);
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Switch project" })).toContainText(
    "A1 of account one",
  );

  // The project switcher lists the person's own projects only.
  await page.getByRole("button", { name: "Switch project" }).click();
  await expect(page.getByRole("menu", { name: "Projects" })).not.toContainText("B1 of account two");
  await page.keyboard.press("Escape");

  // The account page names the person signed in.
  await page.goto("/settings");
  await page.locator('[data-control="settings.application.account"]').click();
  await expect(page.locator(".settings-body")).toContainText(ada);

  // Typing the address of another account's project: the server refuses, in plain words.
  await page.goto(`/projects/${otherProject}`);
  await expect(page.getByRole("alert")).toContainText("No such project was found.");
  await expect(page.locator("[data-shell-ready]")).toHaveCount(0);
  await expect(page.getByText("B1 of account two")).toHaveCount(0);

  // Signing out returns to the sign-in screen, and the projects page needs signing in again.
  await page.goto("/");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("V1: the project list is the server's list for the account", async ({ page, request }) => {
  const person = newPerson("cy");
  const who = await signIn(request, person);
  await createProject(request, who, "C1");
  await createProject(request, who, "C2");
  await signInByScreen(page, person);
  await expect(page.getByRole("link", { name: /C1/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /C2/ })).toBeVisible();
});

test("V22: a real name signs in, and a refused name is told the rule", async ({ page }) => {
  // B0.18 R31 (fault 7, D-119 item 5): capitals, spaces and hyphens are a name's own letters.
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByLabel("Test person").fill("Prakash!");
  await page.getByRole("button", { name: "Sign in" }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("letters, digits, spaces and hyphens");
  await expect(alert).toContainText('"!"');
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.getByLabel("Test person").fill("Prakash Rai");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
  await page.goto("/settings");
  await page.locator('[data-control="settings.application.account"]').click();
  await expect(page.locator(".settings-body")).toContainText("Prakash Rai");
});

test("V15: a project's address keeps its sign-in in a new tab, and opens after sign-in when signed out", async ({
  browser,
}) => {
  // B0.18 R19 (fault 13). Signed in on screen, a project made and open.
  const person = newPerson("tab");
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const first = await context.newPage();
  await signInByScreen(first, person);
  await first.getByLabel("New project name").fill("Tabbed house");
  await first.getByRole("button", { name: "Create project" }).click();
  // The new project opens by itself (R18), or from its link on the projects page.
  const ready = first.locator("[data-shell-ready]");
  const link = first.getByRole("link", { name: /Tabbed house/ });
  await expect(ready.or(link).first()).toBeVisible();
  if (!(await ready.isVisible())) await link.click();
  await expect(first).toHaveURL(/\/projects\/[0-9a-f]{32}$/);
  const address = first.url();

  // A second tab of the same browser: the project, with no sign-in screen.
  const second = await context.newPage();
  await second.goto(address);
  // A new tab loads the application and its core once more: as long as elsewhere a project may
  // take to open (B1.31 R25, the failure of 2026-12-21).
  await expect(second.locator("[data-shell-ready]")).toBeVisible({ timeout: 20_000 });
  await expect(second).toHaveURL(address);
  await expect(second.getByRole("button", { name: "Switch project" })).toContainText(
    "Tabbed house",
  );
  await expect(second.getByLabel("Test person")).toHaveCount(0);

  // A third browser, signed out: the sign-in screen, then that project.
  const third = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 } })
  ).newPage();
  await third.goto(address);
  await expect(third).toHaveURL(/\/sign-in$/);
  await third.getByLabel("Test person").fill(person);
  await third.getByRole("button", { name: "Sign in" }).click();
  await expect(third).toHaveURL(address);
  await expect(third.locator("[data-shell-ready]")).toBeVisible();
  await toEarlierScreen(third);
  await third.goto(address);
  await expect(third.locator("[data-shell-ready]")).toBeVisible();
  await expect(third.getByRole("button", { name: "Switch project" })).toContainText("Tabbed house");
});
