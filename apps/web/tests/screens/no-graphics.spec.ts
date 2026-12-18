/**
 * B0.5 T26 defect: in a browser that cannot draw 3D graphics (WebGL switched off or missing),
 * the plan window failed silently and the person saw nothing. Found when the Firefox smoke test
 * failed on the pipeline's machines, and reproduced with WebGL switched off. Each drawing window
 * now says why it cannot draw, and the rest of the workspace keeps working.
 */
import { expect, test } from "@playwright/test";
import { keepInside } from "../site.js";
import { createProject, inStep, signIn, signInPage } from "../session.js";

// Chromium with its 3D graphics (WebGL) switched off.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

test("without 3D graphics, the plan says why it cannot draw, and the workspace still works", async ({
  page,
  request,
}) => {
  await keepInside(page);
  const who = await signIn(request);
  const project = await createProject(request, who, "No graphics");
  await signInPage(page, who);
  await page.goto(`/projects/${project}`);
  const plan = page.locator("[data-plan]");
  await expect(plan.locator(":scope > [data-no-graphics]")).toContainText(/cannot draw the plan/i);
  // One message is seen, not one for the plan and one for the map under it.
  await expect(plan.locator("[data-no-graphics]:visible")).toHaveCount(1);
  await page.screenshot({ path: "test-results/screens/no-graphics.png" });
  await expect(plan).toHaveAttribute("data-ready", "");
  // The rest works: the model is open and changes are saved.
  await inStep(page);
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeVisible();
});
