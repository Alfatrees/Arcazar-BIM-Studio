import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  await shot("70-core-crash"); say("NOW:", (await text("body")).slice(0, 600)); await page.reload(); await L.ready(page).catch((e) => say("not ready", String(e).slice(0, 80))); await wait(1500); say("RELOADED:", (await text("body")).slice(0, 100)); await L.shelf(page, "Issues"); await wait(1500); say((await text(L.left(page))).slice(0, 900)); await shot("71-after-reload");
};
