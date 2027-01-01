import * as L from "./lib.mjs";
export default async ({ page, shot, text, names, wait, say }) => {
  const t = async (n, f) => { try { await f(); say("ok", n); } catch (e) { say("FAILED", n, String(e.message).slice(0, 260)); await shot("zz-" + n); } await wait(300); };
  await t("template", async () => { const x = page.getByRole("button", { name: /^Close/ }); await page.getByLabel("Template").last().selectOption({ label: "House, 3 bedrooms, two storeys" }); await page.getByRole("button", { name: "Use template" }).last().click(); await wait(1200); await shot("t30-schedule-filled"); say((await text(page.locator("[data-plan], main").first()).catch(() => "")).slice(0, 300)); });
  await t("matrix", async () => { await L.concept(page, "Adjacency matrix"); await wait(900); await shot("t31-matrix"); });
  await t("targets", async () => { await L.concept(page, "Area targets"); await wait(900); await shot("t32-targets"); });
};
