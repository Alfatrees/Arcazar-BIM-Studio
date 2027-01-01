import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const f = page.locator('[data-panel="ai"]').getByRole("button", { name: "Fold the chat" }); if (await f.count()) await f.click(); await L.shelf(page, "Rules"); await wait(800); await L.left(page).getByRole("button", { name: "Change authority or use" }).click(); await wait(800); say("1:", await names(L.left(page))); await L.left(page).getByRole("button", { name: "Open the bye-law database" }).click(); await wait(1500); say("2:", (await names("body")).slice(0, 1500), page.url()); await shot("62-database");
};
