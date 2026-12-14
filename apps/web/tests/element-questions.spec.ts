/**
 * B0.11 module D1 (`web.properties`, D-097): the Properties panel shows the selected element's
 * level and questions and an agent's proposed values; an answer and a Confirm become commands
 * (V28). The questions sit in their own error boundary: a planted fault there leaves the rest of
 * the panel editing (V29). A project made in feet shows the panel in feet (V21).
 *
 * The block is 10 × 12.5 m, 2 floors of 3 m. From the catalogue, a block needs its name, floors,
 * floor height and occupancy group for LOD 100; the first three come with `block.add`, so the
 * one open question is the occupancy group, and answering it reaches LOD 100.
 */
import { expect, test, type Page } from "@playwright/test";
import type { RawCommand } from "../src/state/generated/core-api.js";
import { ask, property, showProperties } from "./canvas.js";
import { createProject, inStep, linkReady, signIn, signInPage } from "./session.js";
import { SCREENS } from "./workspace.js";

const ZONE = "0193c000000070008000000000000d01";
const BLOCK = "0193c000000070008000000000000d02";

const commands: RawCommand[] = [
  {
    name: "zone.add",
    version: 1,
    args: { id: ZONE, parent: "site", name: "Z", use: "residential" },
  },
  {
    name: "block.add",
    version: 1,
    args: {
      id: BLOCK,
      parent: ZONE,
      name: "Block A",
      footprint: { box: { centre: [10, 10], width: 10, depth: 12.5, rotation: 0 } },
      floors: 2,
      floor_height: 3,
      base_level: 0,
    },
  },
];

async function withBlock(page: Page): Promise<void> {
  await linkReady(page);
  await inStep(page);
  for (const c of commands) {
    await page.evaluate(async (x) => {
      await window.arcazar?.apply(x);
    }, c);
  }
  await page.evaluate((id) => {
    window.arcazar?.select(id);
  }, BLOCK);
  await inStep(page);
  // B0.18 (D-121 item 4): the Properties panel is the left dock's third tab.
  await showProperties(page);
}

const questions = (page: Page) => page.locator('[data-panel="properties"] [data-questions]');

async function commandNames(page: Page): Promise<string[]> {
  const history = await ask<{ kind: string; command?: { name: string } }[]>(page, "history", {
    from: 1,
    limit: 1000,
  });
  return history.filter((e) => e.kind === "command").map((e) => e.command?.name ?? "");
}

test("V28: answering a question raises the level; confirming an agent's value clears its mark", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Questions");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  await withBlock(page);

  const q = questions(page);
  await expect(q.locator("[data-level-reached]")).toHaveText("Brief");
  await expect(q.locator("[data-level-target]")).toHaveText("LOD 100");
  await expect(q.locator("[data-question]")).toHaveCount(1);
  await expect(q.locator("[data-question]")).toContainText("What is the occupancy (NBC group)");

  // A wrong answer is refused in words and sends nothing.
  const before = await commandNames(page);
  await q.getByLabel("Occupancy (NBC group)", { exact: true }).fill("Z");
  await q.getByLabel("Occupancy (NBC group)", { exact: true }).press("Enter");
  await expect(page.locator("[data-status-message]")).toContainText("A, B, C, D, E, F, G, H or J");
  expect(await commandNames(page)).toEqual(before);

  // "b" is read by the core as group B: one command, and the level rises to LOD 100.
  await q.getByLabel("Occupancy (NBC group)", { exact: true }).fill("b");
  await q.getByLabel("Occupancy (NBC group)", { exact: true }).press("Enter");
  await expect(q.locator("[data-level-reached]")).toHaveText("LOD 100");
  await expect(q.locator("[data-question]")).toHaveCount(0);
  await inStep(page);
  expect(await commandNames(page)).toEqual([...before, "object.set_properties"]);

  // A stand-in agent run proposes a structural system through the server.
  const agent = await request.post("/dev/agent-command", {
    headers: who.headers,
    data: {
      project,
      command: {
        name: "object.set_properties",
        version: 1,
        args: {
          lines: [
            {
              element: BLOCK,
              property: "arc.block.structural_system",
              value: "rcc_frame",
              seen_at: 0,
            },
          ],
        },
      },
    },
  });
  expect(agent.status(), await agent.text()).toBe(200);
  const proposed = q.locator('[data-proposed="arc.block.structural_system"]');
  await expect(proposed).toBeVisible({ timeout: 15_000 });
  await expect(proposed).toContainText("Structural system");
  await expect(proposed).toContainText("rcc_frame");
  // Evidence of the screen (design system, rule 7).
  await page
    .locator('[data-panel="properties"]')
    .screenshot({ path: `${SCREENS}/b0.11-d1-levels-and-questions.png` });
  await proposed.getByRole("button", { name: "Confirm Structural system" }).click();
  await expect(proposed).toHaveCount(0);
  await inStep(page);
  const names = await commandNames(page);
  expect(names.slice(-3)).toEqual([
    "object.set_properties",
    "object.set_properties",
    "property.confirm",
  ]);
});

test("V29: a fault in the questions shows its message with Report, and the panel still edits", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Planted fault");
  await signInPage(page, who);
  await page.addInitScript(() => {
    sessionStorage.setItem("arcazar.plant", "web.properties.questions");
  });
  await page.goto(`/projects/${project}`);
  await withBlock(page);

  const panel = page.locator('[data-panel="properties"]');
  const fault = panel.locator("[data-fault]");
  await expect(fault).toContainText("This part of the panel stopped working");
  await expect(fault).toHaveAttribute("data-fault", "web.properties.failed");
  await expect(fault.getByRole("button", { name: "Report" })).toBeVisible();
  await expect(questions(page)).toHaveCount(0);
  // The rest of the panel still edits: 12 m wide, as the field shows a length.
  await property(page, "Width").fill("12");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue("12.000 m");
});

test("V21: a project made in feet shows the Properties panel in feet", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  await signInPage(page, who);
  await page.goto("/");
  await page.getByLabel("New project name").fill("In feet");
  // B0.18 R46: one unit system drop-down; Imperial is feet and inches ("Feet" is gone).
  await page.getByLabel("Unit system", { exact: true }).selectOption("Imperial");
  await page.getByRole("button", { name: "Create project" }).click();
  // Creating a project opens it (B0.18 R18); it is opened again from its link, as before.
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: /In feet/ }).click();
  await withBlock(page);
  // An Imperial project shows feet and inches, to the nearest 1/8 in (D-127 item 3, D-125
  // item 1, D-129 item 3; before, "32.808 ft" and "41.010 ft").
  // 10 m / 0.0254 = 393.7008 in = 32 ft 9.7008 in; 0.7008 × 8 = 5.6 → 6/8: 32′-9 3/4″.
  // 12.5 m / 0.0254 = 492.126 in = 41 ft 0.126 in; 0.126 × 8 = 1.008 → 1/8: 41′-0 1/8″.
  await expect(property(page, "Width")).toHaveValue("32′-9 3/4″");
  await expect(property(page, "Depth")).toHaveValue("41′-0 1/8″");
  // Areas follow too (review of the close): 10 × 12.5 = 125 m²; 1 ft² = 0.092 903 04 m²;
  // 125 / 0.092 903 04 = 1,345.489 ft², shown to two decimals.
  await expect(property(page, "Footprint")).toHaveValue("1,345.49 ft²");
  // A bare number typed is feet: 40 ft = 12.192 m, shown back as 40′-0″ (before, "40.000 ft").
  await property(page, "Width").fill("40");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue("40′-0″");
  const block = await ask<{ values: Record<string, number> }>(page, "object", { id: BLOCK });
  // Footprint 12.192 × 12.5 = 152.4 m².
  expect(Math.abs((block.values.footprint_area ?? 0) - 152.4)).toBeLessThan(1e-9);
  // The unit system question was answered at set-up.
  const shown = await ask<{ properties: { property: string; text: string }[] }>(
    page,
    "element_properties",
    { element: "project" },
  );
  expect(shown.properties.find((p) => p.property === "arc.project.unit_system")?.text).toBe(
    "imperial",
  );
});

test("V21: a project made in centimetres keeps its areas and its plot area in square metres", async ({
  page,
  request,
}) => {
  // R14 and section 3: metres, millimetres or centimetres. B0.18 R46 (D-122 item 3, D-125
  // item 1): areas and the plot area follow the system and are not chosen; no land unit such
  // as acres for now. So the area and plot area are read where the project shows them.
  const who = await signIn(request);
  await signInPage(page, who);
  await page.goto("/");
  await page.getByLabel("New project name").fill("In centimetres");
  await page.getByLabel("Unit system", { exact: true }).selectOption("Metric");
  await page.getByLabel("Length unit", { exact: true }).selectOption("Centimetres");
  await page.getByRole("button", { name: "Create project" }).click();
  // Creating a project opens it (B0.18 R18); it is opened again from its link, as before.
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: /In centimetres/ }).click();
  await withBlock(page);
  // 10 m = 1,000 cm.
  await expect(property(page, "Width")).toHaveValue(/^1,000(\.\d+)? cm$/);
  await expect(property(page, "Footprint")).toHaveValue("125.00 m²");
  const shown = await ask<{ properties: { property: string; text: string }[] }>(
    page,
    "element_properties",
    { element: "project" },
  );
  const text = (id: string) => shown.properties.find((p) => p.property === id)?.text;
  expect(text("arc.project.unit_system")).toBe("metric");
  // The projects page stores no area unit of its own: areas follow the system (B0.18 R46).
  expect(
    shown.properties.some((p) => p.property === "arc.project.area_unit" && p.text !== ""),
  ).toBe(false);
  expect(
    shown.properties.some((p) => p.property === "arc.project.plot_area_unit" && p.text !== ""),
  ).toBe(false);
  // Manage > Project information and units shows the area units that follow Metric.
  await page.getByRole("tab", { name: "Manage", exact: true }).click();
  await page
    .locator('[data-bar="tools"] [data-control="manage.manage.project-information-and-units"]')
    .click();
  const info = page.locator('[data-panel="site"]');
  await expect(info.getByLabel("Area unit", { exact: true })).toHaveText("Square metres");
  await expect(info.getByLabel("Plot area unit", { exact: true })).toHaveText("Square metres");
});

test("a change never blanks the panel's values while the core answers", async ({
  page,
  request,
}) => {
  // Found while checking D2 (pipeline run 48690365237): after every change, each length and
  // area showed "–" until the core's texts came back, so the panel flickered and a selection
  // or half-typed text in a field was disturbed. The last texts now stay until the new ones
  // arrive.
  const who = await signIn(request);
  const project = await createProject(request, who, "No blanking");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  await withBlock(page);
  const width = property(page, "Width");
  await expect(width).toHaveValue("10.000 m");
  // Every frame, the width shown, from just before a change until well after it.
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    const each = () => {
      const inputs = [
        ...document.querySelectorAll<HTMLInputElement>('[data-panel="properties"] label.field'),
      ];
      const w = inputs.find((l) => l.textContent.startsWith("Width"))?.querySelector("input");
      seen.push(w?.value ?? "");
      if (seen.length < 120) requestAnimationFrame(each);
    };
    requestAnimationFrame(each);
  });
  await page.evaluate(async (id) => {
    await window.arcazar?.apply({
      name: "object.set_properties",
      version: 1,
      args: { lines: [{ element: id, property: "arc.comments", value: "a note", seen_at: 2 }] },
    });
  }, BLOCK);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen.length))
    .toBeGreaterThanOrEqual(120);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen.filter((v) => v !== "10.000 m")).toEqual([]);
});
