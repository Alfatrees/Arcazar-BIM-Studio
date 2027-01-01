export default async ({ page, shot, text, names, wait, say }) => {
  const left = page.locator('[data-panel="left"]');
  say("circle rate holds:", await left.getByLabel(/Circle rate/).inputValue(), "|", await left.getByLabel(/Circle rate/).getAttribute("aria-invalid"));
  await left.getByLabel(/Circle rate/).fill(""); await page.keyboard.press("Tab"); await wait(400);
  if (!(await left.getByLabel("Search an address").count())) await left.getByRole("button", { name: "Search: Address" }).click();
  await left.getByLabel("Search an address").last().fill("Aliganj Lucknow"); await wait(3500);
  say(await text(left)); await shot("05-search");
  const r = left.getByRole("option").or(left.locator("li button")).first(); say("first:", await text(r)); await r.click(); await wait(3500);
  say(await text(left)); say("foot", await text(".foot")); await shot("06-pin");
};
