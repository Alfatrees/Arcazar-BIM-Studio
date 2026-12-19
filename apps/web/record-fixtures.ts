/**
 * Records the prepared models of the browser tests (D-131 item 5) into `tests/fixtures/`.
 *
 * Each model is built here through the screen, with the same helpers the browser tests use, and
 * the project's history is then read from the server and saved as the list of commands that made
 * it. So a prepared model holds exactly what a person's clicks make. Run it again when a command
 * changes (`just record-fixtures`); the harness's tests check that every saved model is still
 * accepted by the core.
 */
import { writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { Entry, RawCommand } from "./src/state/generated/core-api.js";
import { blockOnScreen, clickAt, openPlan } from "./tests/canvas.js";
import { inStep, signIn, signInPage } from "./tests/session.js";

interface Recipe {
  name: string;
  about: string;
  build: (page: Page) => Promise<void>;
}

/** Architecture > a tool, from the bar or from its group's pop-up. */
async function architectureTool(page: Page, id: string, group: string): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Architecture", exact: true }).click();
  const onBar = page.locator(`[data-bar="tools"] [data-control="${id}"]`);
  if ((await onBar.count()) === 0) {
    await page.getByRole("button", { name: `All ${group} tools` }).click();
    await page.getByRole("dialog").locator(`[data-control="${id}"]`).click();
  } else {
    await onBar.click();
  }
}

const options = (page: Page) => page.locator("[data-plan] .plan-options");

const RECIPES: Record<string, Recipe> = {
  empty: {
    name: "Empty",
    about: "A new project with nothing in it: made by the projects page, no command.",
    build: async (page) => {
      await openPlan(page, false);
    },
  },
  plot: {
    name: "Plot F2",
    about:
      "Plot F2 of B0.5, a 30 by 40 m rectangle of 1,200 m², typed on screen as four bearings " +
      "and distances (30 m at 90°, 40 m at 0°, 30 m at 270°, 40 m at 180°) by `typeF2`.",
    build: async (page) => {
      await openPlan(page);
    },
  },
  block: {
    name: "Block",
    about:
      "No plot. A box of 10 by 10 m clicked at (15, 20) with the Box tool (x 10 to 20, y 15 " +
      "to 25), Floors 2 typed in Properties, then Promote to > Block: levels Ground and Level " +
      "1, 3 m apart (`blockOnScreen`).",
    build: async (page) => {
      await openPlan(page, false);
      await blockOnScreen(page, [15, 20], 2);
    },
  },
  "block-three-floors": {
    name: "Block of three floors",
    about:
      "No plot. As `block`, with Floors 3: a box of 10 by 10 m at (15, 20), levels Ground, " +
      "Level 1 and Level 2, 3 m apart (`blockOnScreen`).",
    build: async (page) => {
      await openPlan(page, false);
      await blockOnScreen(page, [15, 20], 3);
    },
  },
  "grid-rooms": {
    name: "Grid with a room",
    about:
      "No plot. A box of 10 by 10 m at (15, 20), one floor, promoted to a block; its grid by " +
      "Architecture > Grid, bays 4, 4 across and 5 along, clicked at its south-west corner " +
      "(10.1, 15.1), so line 2 is at x = 14; a Rectangle room on Box, Ground from (10.5, 16) to " +
      "(13, 18). The set-up of planning.spec.ts F16 and F23.",
    build: async (page) => {
      await openPlan(page, false);
      await blockOnScreen(page, [15, 20], 1);
      await architectureTool(page, "architecture.datum.grid", "Datum");
      await options(page).getByLabel("Bays across").fill("4, 4");
      await options(page).getByLabel("Bays along").fill("5");
      await clickAt(page, [10.1, 15.1]);
      await architectureTool(page, "architecture.build.rooms-and-areas", "Build");
      await options(page).getByLabel("Level").selectOption({ label: "Box, Ground" });
      await options(page).getByLabel("Shape").selectOption({ label: "Rectangle" });
      await clickAt(page, [10.5, 16]);
      await clickAt(page, [13, 18]);
    },
  },
  "feet-block": {
    name: "Feet",
    about:
      "No plot. A project created as Imperial on the projects page (lengths in feet and " +
      "inches), then a box of 10 by 10 m at (15, 20), Floors 3, promoted to a block " +
      "(`blockOnScreen`).",
    build: async (page) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await signInPage(page, await signIn(page.request));
      await page.goto("/");
      await page.getByLabel("New project name").fill("Feet");
      await page.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
      await page.getByRole("button", { name: "Create project" }).click();
      await page.locator("[data-plan][data-ready]").waitFor();
      await blockOnScreen(page, [15, 20], 3);
    },
  },
};

for (const [file, recipe] of Object.entries(RECIPES)) {
  test(file, async ({ page }) => {
    await recipe.build(page);
    await inStep(page);
    const project = /\/projects\/([0-9a-f]+)/.exec(page.url())?.[1];
    if (project === undefined) throw new Error(`no project in ${page.url()}`);
    const token = await page.evaluate(
      () =>
        (JSON.parse(sessionStorage.getItem("arcazar.session") ?? "{}") as { token: string }).token,
    );
    const answer = await page.request.get(`/api/v1/projects/${project}/history`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(answer.status()).toBe(200);
    const { entries } = (await answer.json()) as { entries: Entry[] };
    expect(entries.map((e) => e.kind).filter((k) => k !== "command")).toEqual([]);
    // Since B0.14 a stored command holds each free text by reference (R14) and the server
    // keeps the texts beside the saved state (T12, D-139): each command is saved as it was sent,
    // its texts put back, so the fixture replays as the person's commands.
    const state = await page.request.get(`/api/v1/projects/${project}/state`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(state.status()).toBe(200);
    const texts =
      (
        (await state.json()) as {
          saved_state: { texts?: { texts: Record<string, Record<string, string>> } };
        }
      ).saved_state.texts?.texts ?? {};
    const asSent = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(asSent);
      if (v === null || typeof v !== "object") return v;
      const o = v as Record<string, unknown>;
      const keys = Object.keys(o);
      if (keys.length === 2 && typeof o.text_id === "string" && typeof o.version === "number") {
        const text = texts[o.text_id]?.[String(o.version)];
        if (text === undefined)
          throw new Error(`text ${o.text_id} v${String(o.version)} not found`);
        return text;
      }
      return Object.fromEntries(keys.map((k) => [k, asSent(o[k])]));
    };
    const commands = entries.map((e) => asSent(e.command) as RawCommand);
    const saved = { name: recipe.name, about: recipe.about, commands };
    writeFileSync(`tests/fixtures/${file}.json`, `${JSON.stringify(saved, null, 2)}\n`);
  });
}
