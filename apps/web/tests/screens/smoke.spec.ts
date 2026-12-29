/**
 * B0.5 check V20 (R21, D-039): the main flow in each supported browser. This one test runs in
 * Chromium with the rest, and on its own in Firefox and in WebKit (Safari's engine), as the
 * Playwright projects `firefox` and `webkit` say.
 *
 * A person signs in on the sign-in screen, creates a project and opens it, adds a box with the
 * Box tool, and sees it in the 3D view: the scene holds a box with the box's footprint and
 * height. Expected values are worked out beside them.
 */
import { expect, test } from "@playwright/test";
import { keepInside } from "../site.js";
import { newPerson, toEarlierScreen } from "../session.js";
import { bothWindows, SCREENS } from "../workspace.js";

interface SceneObject {
  id: string;
  kind: string;
  triangles: number[];
}

test("V20: sign in, open a project, add a box, see it in 3D", async ({ page, browserName }) => {
  test.setTimeout(120_000);
  await keepInside(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  // Sign in on the sign-in screen.
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByLabel("Test person").fill(newPerson(`smoke-${browserName}`));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
  await toEarlierScreen(page);
  await page.goto("/");

  // Create a project; it opens (B0.18 R18). Then open it again from its link on the projects page.
  await page.getByLabel("New project name").fill(`Smoke in ${browserName}`);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.locator("[data-shell-ready]")).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: new RegExp(`Smoke in ${browserName}`) }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f]{32}$/);
  await page.locator("[data-plan][data-ready]").waitFor();

  // The 3D window, before the box: kept to compare with after.
  const view3d = page.locator("[data-view3d][data-ready]");
  await bothWindows(page);
  await expect(view3d).toBeVisible();
  const before = await view3d.screenshot();

  // Add a box with the Box tool: the default box is 10 by 10 m, with a floor height of 3 m and
  // no floors yet.
  await page.getByRole("tab", { name: "Concept", exact: true }).click();
  await page
    .locator('[data-bar="tools"]')
    .getByRole("button", { name: "Box", exact: true })
    .click();
  const plan = await page.locator("[data-plan]").boundingBox();
  if (plan === null) throw new Error("no plan window");
  await page.mouse.click(plan.x + plan.width / 2, plan.y + plan.height / 2);
  await expect
    .poll(() => page.evaluate(() => window.arcazar?.selection()))
    .toMatch(/^[0-9a-f]{32}$/);
  const box = await page.evaluate(() => window.arcazar?.selection());

  // D-064: Firefox on the pipeline's machines has no 3D graphics at all. There, and only when the
  // pipeline says so, the 3D window must say it cannot draw, and the model must hold the 10 × 10 m
  // box. Firefox's drawing is judged on a real computer with `just browsers`.
  if (browserName === "firefox" && process.env.ARCAZAR_FIREFOX_NO_3D === "1") {
    await expect(page.locator("[data-view3d] > [data-no-graphics]")).toContainText(
      /cannot draw the 3D view/i,
    );
    const held = await page.evaluate((id) => window.arcazar?.query("object", { id }), box);
    expect(held).toMatchObject({ parameters: { shape: { box: { width: 10, depth: 10 } } } });
    await page.screenshot({ path: `${SCREENS}/smoke-${browserName}-no-3d.png` });
    return;
  }

  // The 3D view draws it as its 10 × 10 m footprint, flat on the ground: the core extrudes a
  // sketch only once it has floors (floors × floor height), and the Box tool gives none.
  await expect
    .poll(async () => page.evaluate(() => window.arcazar?.view3d?.objects().map((o) => o.id)))
    .toContain(box);
  const scene = (await page.evaluate(() => window.arcazar?.view3d?.objects())) as SceneObject[];
  const drawn = scene.find((o) => o.id === box);
  if (drawn === undefined) throw new Error("the box is not in the 3D scene");
  expect(drawn.kind).toBe("box");
  const xs = drawn.triangles.filter((_, i) => i % 3 === 0);
  const ys = drawn.triangles.filter((_, i) => i % 3 === 1);
  const zs = drawn.triangles.filter((_, i) => i % 3 === 2);
  // Display data is 32-bit: within 0.1 mm (DISPLAY_POSITION).
  expect(Math.abs(Math.max(...xs) - Math.min(...xs) - 10)).toBeLessThanOrEqual(1e-4);
  expect(Math.abs(Math.max(...ys) - Math.min(...ys) - 10)).toBeLessThanOrEqual(1e-4);
  expect(Math.abs(Math.max(...zs) - Math.min(...zs))).toBeLessThanOrEqual(1e-4);
  // And the box is on screen: the 3D window's picture changed. Saved as evidence.
  await expect
    .poll(async () => (await view3d.screenshot()).equals(before), {
      message: "the 3D window's picture did not change",
    })
    .toBe(false);
  await page.screenshot({ path: `${SCREENS}/smoke-${browserName}.png` });
});
