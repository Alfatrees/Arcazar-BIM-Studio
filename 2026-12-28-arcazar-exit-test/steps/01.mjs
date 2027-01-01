export default async ({ page, shot, text, names, wait, say }) => {
  await page.goto("http://localhost:4173/");
  await page.getByLabel("Test person").fill("Exit test"); await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("heading", { name: "Your projects" }).waitFor(); await wait(800);
  say(await text("body")); say(await names("body")); await shot("01-projects");
  await page.goto("http://localhost:4173/settings"); await page.getByRole("checkbox", { name: "Use the new screen" }).check(); await wait(800);
  await page.goto("http://localhost:4173/"); await page.getByRole("heading", { name: "Your projects" }).waitFor(); await wait(500); await shot("02-projects-new");
};
