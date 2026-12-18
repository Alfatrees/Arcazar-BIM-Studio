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
  // The server's answer is damaged until the route is taken away.
  await page.route(`**/api/v1/projects/${project}/state`, async (route) => {
    const answer = await route.fetch();
    const body = (await answer.json()) as Record<string, unknown>;
    await route.fulfill({ response: answer, json: { ...body, saved_state: { damaged: true } } });
  });
  await page.goto(`/projects/${project}`);
  const failed = page.locator('[data-page="failed"]');
  await expect(failed.getByRole("alert")).toContainText(/could not be opened/i);
  await page.screenshot({ path: "test-results/screens/review-open-failed.png" });
  // Wait for any damaged answer still on its way before taking the route away.
  await page.unrouteAll({ behavior: "wait" });
  await failed.getByRole("button", { name: "Try again" }).click();
  await expect(failed).toHaveCount(0);
  await linkReady(page);
  await inStep(page);
  await expect(page.locator("[data-plan][data-ready]")).toBeVisible();
});
