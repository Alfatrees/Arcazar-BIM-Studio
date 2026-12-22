/**
 * B0.5 review, finding 7: when the model cannot be opened for a reason waiting will not mend
 * (here the server's saved state cannot be read by the core), the screen says so in plain words
 * and offers "Try again", instead of waiting for ever. Trying again once the cause is gone opens
 * the project.
 */
import { expect, test } from "@playwright/test";
import { createProject, inStep, linkReady, signIn, signInPage } from "../session.js";

test("a project that cannot be opened says so and opens on Try again", async ({
  page,
  request,
}) => {
  const who = await signIn(request);
  const project = await createProject(request, who, "Damaged");
  await signInPage(page, who);
  // The server's answer is damaged until the route is taken away. Looking again, the page names
  // the option it opened (B0.7).
  const state = `**/api/v1/projects/${project}/state*`;
  let onTheirWay = 0;
  await page.route(state, async (route) => {
    onTheirWay++;
    const answer = await route.fetch();
    const body = (await answer.json()) as Record<string, unknown>;
    await route.fulfill({ response: answer, json: { ...body, saved_state: { damaged: true } } });
    onTheirWay--;
  });
  await page.goto(`/projects/${project}`);
  const failed = page.locator('[data-page="failed"]');
  await expect(failed.getByRole("alert")).toContainText(/could not be opened/i);
  await page.screenshot({ path: "test-results/screens/review-open-failed.png" });
  // From here the server's own answer, held until "Try again" is pressed: the page also looks
  // again by itself, and would open the project before the click (seen on GitHub, 2026-12-22).
  let press = () => {};
  const pressed = new Promise<void>((done) => {
    press = done;
  });
  await page.route(state, async (route) => {
    await pressed;
    await route.continue();
  });
  // Wait for any damaged answer still on its way.
  await expect.poll(() => onTheirWay).toBe(0);
  await failed.getByRole("button", { name: "Try again" }).click();
  press();
  await expect(failed).toHaveCount(0);
  await linkReady(page);
  await inStep(page);
  await expect(page.locator("[data-plan][data-ready]")).toBeVisible();
});
