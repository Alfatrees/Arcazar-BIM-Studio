import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await L.newProject(page, "All tools"); await L.pin(page, 26.8508, 80.9993); await L.sides(page, [60, 50, 60, 50], [90, 90, 90, 90]); await L.front(page, "A", 18); await L.closeLeft(page); await page.getByRole("tab", { name: "Concept", exact: true }).click(); await wait(400);
  const groups = await page.locator(".tools-row").getByRole("button", { name: /^All \d+ tools of/ }).all(); say("groups", groups.length); const tools = new Set(); for (const b of await page.locator(".tools-row [data-control]").all()) { const c = await b.getAttribute("data-control"); tools.add(c + "|" + ((await b.getAttribute("aria-label")) || (await b.innerText())).replace(/\s+/g, " ") + "|" + ((await b.getAttribute("aria-disabled")) === "true" || (await b.isDisabled()) ? "grey" : "on")); }
  for (const g of groups) { await g.click(); await wait(300); for (const b of await page.locator(".menu [data-control], [role=dialog] [data-control]").all()) { tools.add((await b.getAttribute("data-control")) + "|" + ((await b.getAttribute("aria-label")) || (await b.innerText())).replace(/\s+/g, " ").slice(0, 40) + "|" + ((await b.getAttribute("aria-disabled")) === "true" || (await b.isDisabled()) ? "grey" : "on")); } await page.keyboard.press("Escape"); await wait(150); }
  say([...tools].join("\n"));
};
