import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await page.getByText("Dark", { exact: true }).first().click(); await wait(500); await page.getByText("Back to the workspace").click(); await L.ready(page).catch(() => {}); await wait(5000); await shot("n35-dark-later"); await page.reload(); await L.ready(page); await wait(3000); await shot("n36-dark-reloaded");
};
