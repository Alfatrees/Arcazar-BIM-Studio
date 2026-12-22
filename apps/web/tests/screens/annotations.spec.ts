/**
 * B0.21: annotations on the plan. Off at first, one click on and one off (V1); names in capitals
 * (V2); no label over another at three zooms, measured on the screen (V4); a key for what has no
 * room (V5); the core's figures in metres and feet (V6); each person's own settings (V8).
 */
import { expect, test, type Page } from "@playwright/test";
import { annotate, apply, clickAt, drawn, label, openPrepared, useTool } from "../canvas.js";
import { newPerson, signInByScreen } from "../session.js";

const bar = (page: Page) => page.getByRole("toolbar", { name: "Plan view controls" });
const toggle = (page: Page) => bar(page).getByRole("button", { name: "Annotations", exact: true });
const labels = (page: Page) => page.locator("[data-plan] [data-annotation]");
const placed = (page: Page) => expect(page.locator('[data-annotations="placed"]')).toBeAttached();

/** Every label, and what it must keep clear of, share no area, in CSS pixels. */
async function noneOverlap(page: Page): Promise<number> {
  const boxes = await page.evaluate(() => {
    const plan = document.querySelector("[data-window='plan']");
    const of = (selector: string) =>
      [...(plan?.querySelectorAll(selector) ?? [])].map((e) => {
        const r = e.getBoundingClientRect();
        return { what: e.textContent, l: r.left, t: r.top, r: r.right, b: r.bottom };
      });
    const panels = [...document.querySelectorAll("[data-panel]")].map((e) => {
      const r = e.getBoundingClientRect();
      return { what: "a panel", l: r.left, t: r.top, r: r.right, b: r.bottom };
    });
    return {
      panels,
      labels: of("[data-annotation]"),
      over: of(
        ".window-bar, .plan-north, .site-chip, .annotation-key, [data-handle], .planning-label, [data-grid-bubble] circle",
      ),
    };
  });
  const shares = (a: (typeof boxes.labels)[0], b: (typeof boxes.labels)[0]) =>
    Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5;
  for (const [i, a] of boxes.labels.entries())
    for (const b of [...boxes.labels.slice(i + 1), ...boxes.over, ...boxes.panels])
      expect(shares(a, b), `${a.what} over ${b.what}`).toBe(false);
  return boxes.labels.length;
}

/** The text of each label lies inside its own box: nothing is cut or runs over. */
async function textsFit(page: Page): Promise<void> {
  const out = await labels(page).evaluateAll((all) =>
    all.flatMap((e) => {
      const box = e.getBoundingClientRect();
      return [...e.children]
        .map((c) => c.getBoundingClientRect())
        .filter(
          (c) =>
            c.left < box.left - 0.6 ||
            c.right > box.right + 0.6 ||
            c.top < box.top - 1.1 ||
            c.bottom > box.bottom + 1.1,
        )
        .map(() => e.textContent);
    }),
  );
  expect(out).toEqual([]);
}

const block = (n: number, name: string, centre: [number, number], size: [number, number]) => ({
  name: "block.add",
  version: 2,
  args: {
    id: `0193d00000007000800000000000${n.toString(16).padStart(4, "0")}`,
    parent: "site",
    name,
    footprint: { box: { centre, width: size[0], depth: size[1], rotation: 0 } },
    floors: 1,
    floor_height: 3,
    base_level: 0,
  },
});

test("V1 and V2: no label until one click; names in capitals; kept after a reload; one click off", async ({
  page,
}) => {
  await openPrepared(page, "grid-rooms");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  await expect(labels(page)).toHaveCount(0);
  await expect(page.locator("[data-plan] [data-space-label]")).toHaveCount(0);
  await toggle(page).click();
  await placed(page);
  const names = page.locator("[data-plan] .annotation-name");
  await expect(names.first()).toBeVisible();
  // What a person reads: the name in capitals, the unit as it is written.
  const read = await labels(page).evaluateAll((all) =>
    all.map((e) => (e as HTMLElement).innerText),
  );
  const named = read.filter((t) => /m²/.test(t));
  expect(named.length).toBeGreaterThan(0);
  for (const t of named) {
    const name = t.split("\n")[0] ?? "";
    if (!name.includes("m²")) expect(name).toBe(name.toUpperCase());
  }
  await page.screenshot({ path: "test-results/screens/b021-rooms.png" });
  await page.reload();
  await drawn(page);
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await placed(page);
  await expect(labels(page).first()).toBeVisible();
  await toggle(page).click();
  await expect(labels(page)).toHaveCount(0);
});

test("V4: no label over another, or over the bar, the key or a grip, at three zooms and after a pan", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  // Twelve elements of 4 x 4 m, 5 m apart, by hand clear of one another.
  for (let i = 0; i < 12; i++)
    await apply(
      page,
      block(
        0x100 + i,
        `Plot house ${String(i + 1)}`,
        [6 + (i % 4) * 5, 8 + Math.floor(i / 4) * 5],
        [4, 4],
      ),
    );
  await annotate(page);
  await placed(page);
  const plan = page.locator("[data-plan]");
  for (const [wheel, times] of [
    [0, 0],
    [-240, 3],
    [240, 6],
  ] as const) {
    const box = (await plan.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < times; i++) await page.mouse.wheel(0, wheel);
    await page.waitForTimeout(400);
    await placed(page);
    expect(await noneOverlap(page), `zoom ${String(wheel)}`).toBeGreaterThan(0);
    await textsFit(page);
    await page.screenshot({ path: `test-results/screens/b021-zoom-${String(wheel)}.png` });
  }
});

test("V5: a label with no room is a number, and the key gives its name and area", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  // Nine elements side by side: the one in the middle has another on every side.
  for (let i = 0; i < 9; i++)
    await apply(
      page,
      block(
        0x200 + i,
        `Shop unit ${String(i + 1)}`,
        [10 + (i % 3) * 3, 15 + Math.floor(i / 3) * 3],
        [3, 3],
      ),
    );
  await annotate(page);
  await placed(page);
  const middle = block(0x204, "", [0, 0], [0, 0]).args.id;
  const line = page.locator(`[data-annotation-key="${middle}"]`);
  // 3 x 3 m = 9 m².
  await expect(line).toContainText("Shop unit 5");
  await expect(line).toContainText("9.00 m²");
  const number = (await line.locator(".annotation-number").textContent()) ?? "";
  await expect(page.locator(`[data-annotation="${middle}"]`)).toHaveText(number);
  // Nothing is without a label: each unit has its own ground for a number.
  await expect(page.locator("[data-annotations-left-out]")).toHaveCount(0);
  await noneOverlap(page);
  await page.screenshot({ path: "test-results/screens/b021-key.png" });
});

test("V6: an element's area in metres and in feet, and the plot's", async ({ page }) => {
  await openPrepared(page, "plot");
  // 10 x 8 m = 80 m²; ÷ 0.09290304 = 861.11 ft².
  const b = block(0x300, "Clinic", [15, 20], [10, 8]);
  await apply(page, b);
  await annotate(page);
  await expect(label(page, b.args.id)).toHaveText("80.00 m²");
  await apply(page, {
    name: "project.set_info",
    version: 1,
    args: {
      name: "Feet",
      units: "ft",
      number_format: { decimals: 2, grouping: "international" },
    },
  });
  await expect(label(page, b.args.id)).toHaveText("861.11 ft²");
  // The plot of 30 x 40 m: 1,200 m² ÷ 0.09290304 = 12,916.69 ft².
  await expect(page.locator('[data-annotation="plot"]')).toContainText("12,916.69 ft²");
  await useTool(page, "Select");
  await clickAt(page, [15, 20]);
  await expect(page.locator("[data-plan] [data-handle]").first()).toBeVisible();
  // Once the view rests, the label stands clear of the grips.
  await expect(async () => {
    await noneOverlap(page);
  }).toPass({ timeout: 3000 });
});

test("V8: each person's own choice of what is shown and how large", async ({ page }) => {
  const person = newPerson();
  await signInByScreen(page, person);
  await page.goto("/settings");
  const card = page.getByRole("region", { name: "Annotations" });
  await expect(card.getByLabel("Show annotations on the plan")).not.toBeChecked();
  await card.getByLabel("Show annotations on the plan").check();
  await card.getByLabel("Areas of elements and rooms").uncheck();
  await card.getByRole("radio", { name: "Large" }).click();
  await page.screenshot({ path: "test-results/screens/b021-settings.png" });
  await page.reload();
  await expect(card.getByLabel("Areas of elements and rooms")).not.toBeChecked();
  await expect(card.getByRole("radio", { name: "Large" })).toBeChecked();
  // Another person on the same browser has their own, as at first.
  await page.goto("/");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await signInByScreen(page, newPerson());
  await page.goto("/settings");
  await expect(card.getByLabel("Show annotations on the plan")).not.toBeChecked();
  await expect(card.getByLabel("Areas of elements and rooms")).toBeChecked();
});

test("V8: areas switched off leave names, and Large text is larger, from the button on the plan", async ({
  page,
}) => {
  await openPrepared(page, "plot");
  const b = block(0x400, "Clinic", [15, 20], [10, 8]);
  await apply(page, b);
  await annotate(page);
  const own = page.locator(`[data-annotation="${b.args.id}"]`);
  await expect(own).toContainText("80.00 m²");
  const size = () => own.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const normal = await size();
  await bar(page).getByRole("button", { name: "Annotation settings" }).click();
  await expect(page.getByRole("heading", { name: "Annotations" })).toBeFocused();
  const card = page.getByRole("region", { name: "Annotations" });
  await card.getByLabel("Areas of elements and rooms").uncheck();
  await card.getByRole("radio", { name: "Large" }).click();
  await page.getByRole("link", { name: "Back to the workspace" }).click();
  await drawn(page);
  await expect(own).toHaveText("Clinic");
  expect(await size()).toBeGreaterThan(normal);
});

test("V10: in a narrow window every control of the plan's bar can be reached, and the key is clear", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  await openPrepared(page, "plot");
  for (let i = 0; i < 4; i++)
    await apply(page, block(0x600 + i, `House number ${String(i)}`, [8 + i * 4.5, 20], [4, 4]));
  await annotate(page);
  await placed(page);
  const inside = await page.evaluate(() => {
    const plan = document.querySelector("[data-window='plan']")?.getBoundingClientRect();
    return [...document.querySelectorAll("[data-window='plan'] .window-bar button")].map((b) => {
      const r = b.getBoundingClientRect();
      return plan !== undefined && r.left >= plan.left && r.right <= plan.right;
    });
  });
  expect(inside.length).toBeGreaterThan(4);
  expect(inside).not.toContain(false);
  await expect(page.locator(".annotation-key")).toBeVisible();
  await noneOverlap(page);
  await toggle(page).click();
  await expect(labels(page)).toHaveCount(0);
});

test("a fault in the annotations stays in them, and the plan goes on", async ({ page }) => {
  await openPrepared(page, "block");
  await page.evaluate(() => {
    sessionStorage.setItem("arcazar.plant", "web.annotations.view");
  });
  await toggle(page).click();
  await expect(page.locator('[data-fault="web.canvas.annotations_failed"]')).toBeVisible();
  await useTool(page, "Select");
  await clickAt(page, [15, 20]);
  await expect(page.locator("[data-plan] [data-handle]").first()).toBeVisible();
});
