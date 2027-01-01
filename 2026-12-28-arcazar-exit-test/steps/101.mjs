export default async ({ page, shot, text, wait, say }) => {
  page.on("response", (r) => { if (/dev|api/.test(r.url())) say(r.status(), r.request().method(), r.url().slice(21, 100)); }); page.on("requestfailed", (r) => say("failed", r.url().slice(0, 100), r.failure()?.errorText));
  await page.goto("http://localhost:4173/"); await wait(2000); say(page.url(), (await text("body")).slice(0, 200));
  if (await page.getByLabel("Test person").count()) { await page.getByLabel("Test person").fill("Exit test"); await page.getByRole("button", { name: "Sign in" }).click(); await wait(15000); say(page.url(), (await text("body")).slice(0, 400)); await shot("zz"); }
};
