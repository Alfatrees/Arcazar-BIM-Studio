import * as L from "./lib.mjs";
const house = /single.?(unit|family)|one (unit|family)/i;
const P = {
  1: ["Plot 1 regular", [12, 20, 12, 20], [90, 90, 90, 90], [["A", 9]], {}, house],
  2: ["Plot 2 corner", [18, 25, 18, 25], [90, 90, 90, 90], [["A", 12], ["D", 9]], { B: "Rear", C: "Side" }, house],
  3: ["Plot 3 irregular", [20, 15, 14.14213562, 11.18033989, 20], [90, 135, 108.43494882, 116.56505118, 90], [["A", 9]], { B: "Side", C: "Side", D: "Rear", E: "Side" }, house],
  4: ["Plot 4 narrow", [6, 22, 6, 22], [90, 90, 90, 90], [["A", 6]], {}, house],
  5: ["Plot 5 large", [40, 50, 40, 50], [90, 90, 90, 90], [["A", 18]], {}, house],
  6: ["Small house", [6, 15, 6, 15], [90, 90, 90, 90], [["A", 6]], {}, house],
  7: ["Small shop", [5, 10, 5, 10], [90, 90, 90, 90], [["A", 12]], {}, /retail|^shop/i],
  8: ["Small office", [12, 20, 12, 20], [90, 90, 90, 90], [["A", 12]], {}, /office/i],
};
export const make = async ({ page, shot, text, say }, n) => {
  const [name, len, ang, fronts, roles, use] = P[n]; const t0 = Date.now();
  await L.newProject(page, name); await L.pin(page, 26.9051, 80.9479); await L.sides(page, len, ang);
  await L.front(page, fronts[0][0], fronts[0][1]); if (fronts[1]) await L.roadOf(page, fronts[1][0], fronts[1][1]);
  for (const [k, v] of Object.entries(roles)) if (!(await L.left(page).locator(`[data-side="${k}"]`).getByRole("radio", { name: v }).isChecked())) await L.role(page, k, v);
  await L.area(page); const o = await L.byelaw(page, use); const r = await text(L.left(page));
  const pick = (re) => (r.match(re)?.[0] ?? "-- not shown: " + re).slice(0, 260);
  say(`\n## ${name} [${o}] ${Date.now() - t0} ms`);
  await L.shelf(page, "Site"); for (const s of "ABCDE") { const e = L.left(page).locator(`[data-side="${s}"]`); if (await e.count()) say("  ", s, await e.getByRole("radio", { checked: true }).evaluateAll((a) => a.map((x) => x.getAttribute("aria-label") || x.labels?.[0]?.innerText || x.innerText).join()), "road", await e.getByLabel(/road/i).first().inputValue().catch(() => "-")); }
  for (const re of [/(Not p|P)ermitted.{0,160}?Clause [\d.]+/, /Ground coverage 0.00 m² of [\d.,]+ m²/, /Built-up area 0.00 m² of [\d.,]+ m².{0,120}/, /Height 0.00 m.{0,60}/, /Inside the setbacks.{0,40}/, /Plot area [\d.,]+ m²/, /Front setback (Reviewed|Unverified).{0,190}?[\d.]+ m Clause/, /Rear setback (Reviewed|Unverified).{0,190}?[\d.]+ m Clause/, /first side (Reviewed|Unverified).{0,190}?[\d.]+ m Clause/, /Floor area ratio (Reviewed|Unverified).{0,160}/, /Maximum floor area ratio (Reviewed|Unverified).{0,120}/, /.{0,80}(purchas|bought).{0,160}/i]) say("  ", pick(re));
  say("   FOOT", (await text(".foot")).slice(0, 110)); await L.shelf(page, "Rules"); await shot(`plot-${n}`);
};
