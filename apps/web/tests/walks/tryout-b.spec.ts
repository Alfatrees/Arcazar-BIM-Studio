/**
 * B0.18 script B (section 8), element properties (B0.11), walked on screen (R33). Only the screen
 * is used: a person signs in on the sign-in screen and creates the project on the projects page,
 * choosing the unit system first; the page's link is used only for its named reads.
 *
 * The person's own units are Imperial: lengths in feet and inches, written 12′-6 1/2″ to 1/8″
 * (D-125), areas in square feet. Hand calculation (1 ft = 0.3048 m, 1 ft² = 0.09290304 m²):
 * - B2: the Box tool's 10 by 10 m box, 100 m² = 100 / 0.09290304 = 1,076.39 ft² on the plan.
 * - B5: Floors above ground (the field "Floors" in Properties) 3, from 2: built-up area
 *   3 × 100 m² = 300 m² = 3,229.17 ft² (2 floors: 2,152.78 ft²).
 * - B6: two Undos take back the floors and then the name; one Redo puts the name back only.
 * - B7: a storey of 40 ft is 40 × 0.3048 = 12.192 m, above the usual 2.7 to 4.5 m (D-121 item 3):
 *   stored with the note "A reference, not a limit.", not refused (D-100).
 */
import { expect, test, type Page } from "@playwright/test";
import { annotate, ask, blockOnScreen, label, property, showProperties } from "../canvas.js";
import { inStep, linkReady, newPerson, signInByScreen } from "../session.js";
import { SCREENS } from "../workspace.js";

const panel = (page: Page) => page.locator('[data-panel="properties"]');
const questions = (page: Page) => panel(page).locator("[data-questions]");

interface Block {
  parameters: { name?: string; floors?: number; floor_height?: number };
}

test("script B: element properties, walked on screen", async ({ page }) => {
  test.setTimeout(180_000);
  const crashes: string[] = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  let block = "";
  const stored = async () => (await ask<Block>(page, "object", { id: block })).parameters;

  await test.step("B1: a new project with the person's own units, chosen before it is created", async () => {
    await signInByScreen(page, newPerson("tb"));
    await page.getByLabel("New project name").fill("Feet house");
    const system = page.getByLabel("Unit system", { exact: true });
    await expect(system.locator("option")).toHaveText(["Metric", "Imperial"]);
    await system.selectOption("Imperial");
    await page.getByRole("button", { name: "Create project" }).click();
    await expect(page.locator("[data-shell-ready]")).toBeVisible();
    // The project loaded first, so the status bar is read with its units.
    await linkReady(page);
    await inStep(page);
    const bar = page.locator('[data-bar="status"]');
    await expect(bar).toContainText("Feet and inches");
    await expect(bar).toContainText("Square feet");
    await page.locator("[data-plan][data-ready]").waitFor();
  });

  await test.step("B2: Concept > Box, a click on the plan, Floors in Properties, Promote to > Block", async () => {
    block = await blockOnScreen(page, [15, 20], 2);
    expect((await ask<{ kind: string }>(page, "object", { id: block })).kind).toBe("block");
    // 100 m² is 1,076.39 ft².
    await annotate(page);
    await expect(label(page, block)).toHaveText("1,076.39 ft²");
    await page.screenshot({ path: `${SCREENS}/tryout-b2-block.png` });
  });

  await test.step("B3: the block selected, the Properties tab: its questions, answered", async () => {
    await showProperties(page);
    await panel(page).getByRole("tab", { name: "Properties", exact: true }).click();
    const q = questions(page);
    await expect(q.locator("[data-level-reached]")).toHaveText("Brief");
    await expect(q.locator("[data-level-target]")).toHaveText("LOD 100");
    // The one question at this stage, in plain words, chosen from the named groups.
    await expect(q.locator("[data-question]")).toHaveCount(1);
    await expect(q.locator("[data-question]")).toContainText("What is the occupancy (NBC group)");
    await q
      .getByLabel("Occupancy (NBC group)", { exact: true })
      .selectOption({ label: "A Residential" });
    await expect(q.locator("[data-level-reached]")).toHaveText("LOD 100");
    await expect(q.locator("[data-question]")).toHaveCount(0);
    await inStep(page);
    await page.locator('[data-panel="properties"]').screenshot({
      path: `${SCREENS}/tryout-b3-questions.png`,
    });
  });

  await test.step("B4: the Elements tab, Needs input ticked: the rows that remain need input", async () => {
    await panel(page).getByRole("tab", { name: "Elements", exact: true }).click();
    const table = panel(page).locator("[data-elements]");
    await expect(table.locator(`[data-element-row="${block}"]`)).toBeVisible();
    await table.getByLabel("Needs input").check();
    // The block's question is answered: it no longer needs input and is gone.
    await expect(table.locator(`[data-element-row="${block}"]`)).toHaveCount(0);
    // Two rows remain, the project and the site. In the assumed phase D1 (Brief) only the
    // project and the site (target Brief) and the block (target LOD 100) have a target; levels
    // have none, so they never need input. The block was answered in B3. The project lacks its
    // design phase and principal use, and the site its latitude, longitude, address and
    // authority: script B places no pin.
    const rows = table.locator("[data-element-row]");
    await expect(rows).toHaveCount(2);
    await expect(table.locator('[data-element-row="project"]')).toHaveCount(1);
    await expect(table.locator('[data-element-row="site"]')).toHaveCount(1);
    // Each row that remains has not reached its target level: it still needs an answer.
    for (let i = 0; i < (await rows.count()); i++) {
      const row = rows.nth(i);
      const reached = await row.locator("[data-level-reached]").textContent();
      const target = await row.locator("[data-level-target]").textContent();
      expect(reached, `row ${String(i + 1)}: reached ${String(reached)}`).not.toBe(target);
    }
    await page.locator('[data-panel="properties"]').screenshot({
      path: `${SCREENS}/tryout-b4-needs-input.png`,
    });
    await table.getByLabel("Needs input").uncheck();
    await panel(page).getByRole("tab", { name: "Properties", exact: true }).click();
  });

  let name0 = "";
  await test.step("B5: Name and Floors above ground edited in Properties, each kept", async () => {
    // As the script says: a click away after each keeps the value (the walk's fault B5, repaired
    // in web.design, PR 111; its test "B5 fault" below). The click lands on the panel's level
    // line, which takes no input.
    const away = () => questions(page).locator("[data-level-reached]").click();
    name0 = (await stored()).name ?? "";
    const name = property(page, "Name");
    await name.fill("House A");
    await away();
    await expect.poll(async () => (await stored()).name).toBe("House A");
    const floors = property(page, "Floors");
    await floors.fill("3");
    await away();
    await expect.poll(async () => (await stored()).floors).toBe(3);
    await expect(name).toHaveValue("House A");
    await expect(floors).toHaveValue("3");
    await expect(property(page, "Built-up area")).toHaveValue("3,229.17 ft²");
    await inStep(page);
  });

  await test.step("B6: Undo twice, Redo once: the name is back, the floors are not", async () => {
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await undo.click();
    await expect.poll(async () => (await stored()).floors).toBe(2);
    await undo.click();
    await expect.poll(async () => (await stored()).name).toBe(name0);
    await expect(property(page, "Name")).toHaveValue(name0);
    await expect(property(page, "Floors")).toHaveValue("2");
    await expect(property(page, "Built-up area")).toHaveValue("2,152.78 ft²");
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect.poll(async () => (await stored()).name).toBe("House A");
    expect((await stored()).floors).toBe(2);
    await expect(property(page, "Name")).toHaveValue("House A");
    await expect(property(page, "Floors")).toHaveValue("2");
    await inStep(page);
  });

  await test.step("B7: a very tall storey is accepted with a note, not refused", async () => {
    const height = property(page, "Floor-to-floor height");
    await height.fill("40'");
    await height.press("Enter");
    // 40 ft = 12.192 m, within 1 mm.
    await expect
      .poll(async () => Math.abs(((await stored()).floor_height ?? 0) - 12.192))
      .toBeLessThan(1e-3);
    await expect(height).toHaveValue("40′-0″");
    const note = questions(page).locator('[data-note="arc.block.floor_height"]');
    await expect(note).toContainText("A reference, not a limit.");
    await expect(panel(page).getByRole("alert")).toHaveCount(0);
    await page.locator('[data-panel="properties"]').screenshot({
      path: `${SCREENS}/tryout-b7-tall-storey.png`,
    });
    await inStep(page);
    await expect(page.locator("[data-fault]")).toHaveCount(0);
    expect(crashes).toEqual([]);
  });
});

/**
 * The fault found walking step B5 (T21): the script says "Click away after each so it is kept"
 * (and script D step 2 the same). Seen: the Name typed in Properties and left by a click on the
 * panel is dropped; the block keeps its old name and no command is sent. The shared field
 * (`apps/web/src/design/controls.tsx`, `Field`) kept a value only on Enter and dropped it on blur.
 * Repaired in its module (`web.design`, PR 111): the field now sends its value when left. This
 * test failed before the repair (T21-walks.txt, first run) and passes after it.
 */
test("B5 fault: a Name typed in Properties and left by a click away is kept", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInByScreen(page, newPerson("tb5"));
  await page.getByLabel("New project name").fill("Click away");
  await page.getByRole("button", { name: "Create project" }).click();
  await linkReady(page);
  await inStep(page);
  await page.locator("[data-plan][data-ready]").waitFor();
  const block = await blockOnScreen(page, [15, 20], 2);
  await showProperties(page);
  const name = property(page, "Name");
  await name.fill("House A");
  // A click away: on the panel's level line, which takes no input.
  await questions(page).locator("[data-level-reached]").click();
  await expect(name).not.toBeFocused();
  await expect
    .poll(async () => (await ask<Block>(page, "object", { id: block })).parameters.name)
    .toBe("House A");
  await expect(name).toHaveValue("House A");
});
