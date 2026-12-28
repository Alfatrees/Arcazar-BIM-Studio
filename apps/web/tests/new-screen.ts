/**
 * Shared steps for the tests of the controls on the new screen (B0.24 V16, B0.26 part 7). Every
 * step goes through the screen; the core is only read.
 */
import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page } from "@playwright/test";
import { control } from "../src/shell/commands.js";
import type { Entry, RawCommand } from "../src/state/generated/core-api.js";
import { ask, clickAt, openPrepared, selected, type Prepared } from "./canvas.js";
import { inStep, linkReady } from "./session.js";
import { toNewScreen } from "./workspace.js";

/** The panel at the left edge. */
export const panel = (page: Page) => page.locator('[data-panel="left"]');
/** A box of the left edge, by its word. */
export const box = (page: Page, name: string) =>
  page.locator(".rail").getByRole("button", { name, exact: true });
/** The Parameters at the right edge. */
export const parameters = (page: Page) => page.locator('[data-panel="parameters"]');
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** A prepared project on the new screen, at 1440 by 900. */
export async function openNew(page: Page, name: Prepared): Promise<void> {
  await openPrepared(page, name);
  await toNewScreen(page);
  await linkReady(page);
}

/** Opens the list of the project and its files. */
export const openFiles = (page: Page) =>
  page.getByRole("button", { name: /^Project and file/ }).click();

/** Opens a discipline's tab, in the row or under More when the letters leave it no room. */
export async function discipline(page: Page, name: string): Promise<void> {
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

/** Where a person finds a control of the register, its list opened. */
export async function find(page: Page, id: string): Promise<Locator> {
  const c = control(id);
  const at = `[data-control="${id}"]`;
  if (c.tab === "Top bar") return page.locator(`.top-row ${at}`);
  if (c.tab === "File") {
    await openFiles(page);
    return page.getByRole("menu").locator(at);
  }
  const row = page.locator(".tools-row");
  if (c.tab === "Home" || (c.tab === "Concept" && c.group === "Edit")) {
    // Concept's own Edit group is the box at the left of every tab, with the tools of Home.
    if (c.tab === "Concept") await discipline(page, "Concept");
    const home = `[data-control="home.${c.label === "Select" ? "select" : c.label === "Measure" ? "measure" : "modify"}.${c.label.toLowerCase()}"]`;
    if ((await row.locator(home).count()) > 0) return row.locator(home);
    await row.getByRole("button", { name: /^Edit(: |$)/ }).click();
    return page.getByRole("menu").locator(home);
  }
  await discipline(page, c.tab);
  if ((await row.locator(at).count()) > 0) return row.locator(at);
  const group = c.group.charAt(0).toUpperCase() + c.group.slice(1);
  await row.getByRole("button", { name: new RegExp(`^All \\d+ tools of ${group}$`) }).click();
  return page.getByRole("menu").locator(at);
}

/** Uses a control of the register as a person does. */
export const press = async (page: Page, id: string) => (await find(page, id)).click();

const history = async (page: Page) =>
  (await ask<Entry[]>(page, "history", { from: 1, limit: 1000 })).filter(
    (e) => e.kind === "command",
  );
/** The names of the commands in the core's history, in order. */
export const names = async (page: Page) => (await history(page)).map((e) => e.command?.name ?? "");
/** The arguments of the newest command, or of the newest with this name. */
export const lastArgs = async (page: Page, name?: string) =>
  (
    (await history(page)).filter((e) => name === undefined || e.command?.name === name).at(-1)
      ?.command as RawCommand | undefined
  )?.args as Record<string, unknown>;
/** Waits until the history has gained exactly these commands after `before`. */
export async function gained(page: Page, before: string[], ...added: string[]): Promise<void> {
  await expect.poll(() => names(page), { timeout: 15_000 }).toEqual([...before, ...added]);
}

/** A box of 10 by 10 m drawn at (15, 20) with Concept > Box and chosen; its identity. */
export async function drawBox(page: Page): Promise<string> {
  await press(page, "concept.sketch.box");
  const options = page.locator("[data-tool-options]");
  for (const name of ["Width", "Depth"]) {
    const field = options.getByLabel(name, { exact: true });
    await field.fill("10");
    await field.press("Enter");
  }
  const before = await names(page);
  await clickAt(page, [15, 20]);
  await gained(page, before, "sketch.add");
  await press(page, "home.select.select");
  return selected(page);
}

export const area = async (page: Page, id: string) =>
  (await ask<{ values: Record<string, number> }>(page, "object", { id })).values.area ?? NaN;

export const fixture = (path: string) =>
  fileURLToPath(new URL(`../../../tests/${path}`, import.meta.url));

/** The tool's own values above the drawing. */
export const options = (page: Page) => page.locator("[data-tool-options]");
export async function type(field: Locator, text: string): Promise<void> {
  await field.fill(text);
  await field.press("Enter");
}

/** The pin typed in the panel Site. */
export async function pin(
  page: Page,
  tool = "site.location.coordinates",
  at: readonly [string, string] = ["26.8467", "80.9462"],
): Promise<void> {
  const before = await names(page);
  await press(page, tool);
  await panel(page).getByLabel("Latitude").fill(at[0]);
  await panel(page).getByLabel("Longitude").fill(at[1]);
  await panel(page).getByRole("button", { name: "Set the pin" }).click();
  await gained(page, before, "site.set_location");
  await inStep(page);
}

/** Side A the front, on a road of 12 m. */
export async function front(page: Page): Promise<void> {
  await press(page, "site.edges.edge-roles-and-road-widths");
  await expect(panel(page)).toHaveAttribute("aria-label", "Site");
  await type(panel(page).getByLabel("Side A: road width"), "12");
  await panel(page).locator('[data-side="A"]').getByRole("radio", { name: "Front" }).click();
}

/** A sheet of the person's own from its file, and Side A the front: what the agents, the
 * envelope and the report ask for. The panel Rules is left open. */
export async function useOwnSheet(page: Page, name: "TEST-A" | "TEST-C"): Promise<void> {
  await box(page, "Rules").click();
  await panel(page)
    .getByLabel("Add a sheet from a file")
    .setInputFiles(fixture(`rules/sheets/${name}.json`));
  await panel(page)
    .getByRole("button", { name: `Use ${name}` })
    .click();
  await front(page);
  await box(page, "Rules").click();
  await expect(panel(page).locator("[data-envelope-area]")).toBeVisible();
  await inStep(page);
}

/** The window of the rooms, with one of its tables chosen by its tool. */
export const rooms = (page: Page) =>
  page.locator('[data-panel="programme"], [data-window="programme"]').first();
export const program = (page: Page, table: string) => press(page, `concept.program.${table}`);
