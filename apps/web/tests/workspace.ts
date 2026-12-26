/**
 * Shared steps for the workspace browser tests (B0.5 module B).
 * Screenshots go to `test-results/screens/`, the folder the repository already ignores.
 */
import { expect, type Page } from "@playwright/test";
import { createProject, signIn, signInPage } from "./session.js";

export const SCREENS = "test-results/screens";

/**
 * Opens the workspace at the reference size, 1440 by 900, with nothing remembered: every test
 * has a fresh browser context, so its storage starts empty (B0.18 R32: no storage is cleared).
 * Since T9 the workspace belongs to a project: a new test person signs in and a new project is
 * opened. With a `path`, that page is opened next, as a person would go there from the project.
 */
export async function openWorkspace(page: Page, path?: string): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  const who = await signIn(page.request);
  await signInPage(page, who);
  await page.goto(`/projects/${await createProject(page.request, who, "Workspace")}`);
  if (path !== undefined) {
    await page.locator("[data-shell-ready]").waitFor();
    await page.goto(path);
  }
  await page.locator("[data-shell-ready]").waitFor();
}

/** The height of an element in CSS pixels. */
export async function heightOf(page: Page, selector: string): Promise<number> {
  const box = await page.locator(selector).first().boundingBox();
  if (box === null) throw new Error(`${selector} is not on screen`);
  return box.height;
}

/** Chooses a theme from the top bar's theme menu. */
export async function chooseTheme(page: Page, name: "Dark" | "Light" | "Wireframe") {
  await page.locator('[data-control="top-bar.top-bar.theme"]').click();
  await page.getByRole("menuitemradio", { name }).click();
}

/** Turns the new screen on in the settings, as a person does, and goes back to the project
 * (B0.24 R23). Its colours open light. */
export async function toNewScreen(page: Page): Promise<void> {
  const project = page.url();
  await page.goto("/settings");
  await page.getByRole("checkbox", { name: "Use the new screen" }).check();
  await page.goto(project);
  await page.locator(".new-frame[data-shell-ready]").waitFor();
  await page.locator("[data-plan][data-ready]").waitFor();
  // The text of the drawing comes a moment later, and the plan is fitted with it.
  await page.locator("[data-sheet]").waitFor({ state: "attached" });
}

/** Chooses a theme of the new screen from its one settings button. */
export async function newTheme(page: Page, name: "Dark" | "Light"): Promise<void> {
  await page.getByRole("button", { name: "Settings, theme, help and account" }).click();
  await page.getByRole("menuitemradio", { name }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", name.toLowerCase());
}

/** Shows the plan and the 3D view side by side, by the button in the status bar. A project opens
 * on the plan alone, and so does a page loaded again (D-171). */
export async function bothWindows(page: Page): Promise<void> {
  const button = page.getByRole("button", { name: "Two windows side by side" });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** Shows the tools of later phases, greyed, by View > Show planned tools, and goes back to the
 * ribbon tab that was open. They are hidden until a person asks (B0.23 R14, D-172 item 6). */
export async function showPlanned(page: Page): Promise<void> {
  const tabs = page.locator('[data-bar="tabs"]');
  const was = (await tabs.locator('[role="tab"][aria-selected="true"]').textContent()) ?? "";
  await tabs.getByRole("tab", { name: "View", exact: true }).click();
  const button = page.getByRole("button", { name: "Show planned tools", exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await tabs.getByRole("tab", { name: was, exact: true }).click();
}
