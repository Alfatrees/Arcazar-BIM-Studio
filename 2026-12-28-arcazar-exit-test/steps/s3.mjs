import * as L from "./lib.mjs";
export default async ({ page, shot, text, wait, say }) => {
  const l = L.left(page); const u = l.getByRole("button", { name: /^Use/ }); say("USES", JSON.stringify(await u.evaluateAll((a) => a.map((x) => x.getAttribute("aria-label") + "|" + x.textContent)))); await u.last().click(); await wait(4000);
  let t = await text(l); say(t.slice(0, 1500)); const n = async () => l.locator("[data-unverified-count]").getAttribute("data-unverified-count"); say("unverified before", await n());
  const row = l.locator(".rules-values li").filter({ hasText: /floor area ratio/i }).first(); await row.getByRole("button").first().click(); await wait(800); say("ROW", await text(row)); await row.scrollIntoViewIfNeeded(); await shot("s3-before");
  say("LINKS", JSON.stringify(await row.getByRole("link").evaluateAll((a) => a.map((x) => x.href))));
  await row.getByRole("button", { name: "Confirm as read in the source" }).click(); await wait(2500); say("ROW AFTER", await text(row)); say("unverified after", await n()); await row.scrollIntoViewIfNeeded(); await shot("s3-after");
};
