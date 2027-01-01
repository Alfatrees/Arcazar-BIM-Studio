// The sample villa: what the study puts in the application. Figures are the core's answers.
import { chromium, person, project, site, open, ask, id } from "./seed.mjs";
const R = (x0, y0, x1, y1) => [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]];
export const ROOMS = {
  Ground: [
    ["Living room", "living_room", R(1.5, 6.5, 6.5, 12.5)], ["Puja room", "puja_room", R(1.5, 12.5, 4, 14.5)],
    ["Powder room", "powder_room", R(4, 12.5, 6.5, 14.5)], ["Foyer", "foyer", R(6.5, 6.5, 10.5, 8.5)],
    ["Dining", "dining", R(6.5, 8.5, 10.5, 14.5)], ["Guest bedroom", "guest_bedroom", R(10.5, 6.5, 15.5, 10.5)],
    ["Kitchen", "kitchen", R(10.5, 10.5, 15.5, 13)], ["Utility", "utility", R(10.5, 13, 15.5, 14.5)],
    ["Staircase", "staircase_hall", R(6.5, 14.5, 10.5, 18.5)], ["Family lounge", "family_lounge", R(1.5, 14.5, 6.5, 18.5)],
    ["Guest toilet", "attached_toilet", R(10.5, 14.5, 13, 18.5)], ["Store", "store", R(13, 14.5, 15.5, 18.5)]],
  "Level 1": [
    ["Master bedroom", "master_bedroom", R(1.5, 6.5, 6.5, 10.5)], ["Dressing", "dressing", R(1.5, 10.5, 4, 14.5)],
    ["Master toilet", "attached_toilet", R(4, 10.5, 6.5, 14.5)], ["Bedroom 2", "bedroom", R(10.5, 6.5, 15.5, 10.5)],
    ["Bedroom 3", "kids_bedroom", R(10.5, 14.5, 15.5, 18.5)], ["Staircase, first floor", "staircase_hall", R(6.5, 14.5, 10.5, 18.5)],
    ["Study", "library", R(1.5, 14.5, 6.5, 18.5)]] };
const PROG = [["Living room", "living_room", 1, 30], ["Dining", "dining", 1, 20], ["Kitchen", "kitchen", 1, 14], ["Guest bedroom", "guest_bedroom", 1, 18],
  ["Family lounge", "family_lounge", 1, 20], ["Master bedroom", "master_bedroom", 1, 22], ["Bedroom 2", "bedroom", 1, 18], ["Bedroom 3", "kids_bedroom", 1, 18],
  ["Study", "library", 1, 15], ["Puja room", "puja_room", 1, 5], ["Store", "store", 1, 8], ["Staff bedroom", "bedroom", 1, 10]];
export async function villa(browser, who, name, { floors = 3 } = {}) {
  const p = await project(who, name); await site(who, p);
  const box = (label, centre, width, depth, h) => ({ id: id(), parent: "site", label, shape: { box: { centre, width, depth, rotation: 0, floor_height: h } } });
  const house = box("Main house", [8.5, 12.5], 14, 12, 3.2), pav = box("Garden pavilion", [6, 20.75], 8, 3, 3), park = box("Parking, two cars", [16.4, 2.25], 5.5, 4.4, 2.8);
  for (const [b, n] of [[house, floors], [pav, 1]]) {
    await p.cmd("sketch.add", b); await p.cmd("object.set_parameter", { id: b.id, name: "floors", value: n });
    await p.cmd("sketch.promote", { id: b.id, kind: "block" }, 2);
  }
  await p.cmd("sketch.add", park);
  await p.cmd("sketch.add", { id: id(), parent: "site", label: "Garden court", shape: { bubble: { centre: [14, 24.6], area: 14 } } });
  await p.cmd("grid.set", { id: id(), block: house.id, across: [5, 4, 5], along: [4, 4, 4], origin: [1.5, 6.5] });
  await p.cmd("programme.set", { programme: { circulation: 0.15, rows: PROG.map(([name, type, count, area]) => ({ name, type, count, size: { area } })) } }, 2);
  for (const [a, b, relation] of [["living_room", "dining", "adjacent"], ["dining", "kitchen", "adjacent"], ["living_room", "guest_bedroom", "near"], ["puja_room", "store", "apart"], ["family_lounge", "dining", "near"]])
    await p.cmd("adjacency.set", { a, b, relation });
  const page = await open(browser, who, p.id);
  const levels = {};
  for (const c of await ask(page, "children", { id: house.id })) if (c.kind === "level") { const o = await ask(page, "object", { id: c.id }); levels[o.parameters.name] = c.id; }
  await page.context().close();
  for (const [level, rooms] of Object.entries(ROOMS)) for (const [name, type, outline] of rooms) {
    const s = id(); await p.cmd("space.place", { id: s, level: levels[level], name, type, outline });
    const row = PROG.findIndex((r) => r[0] === name); if (row >= 0) await p.cmd("space.link", { id: s, fulfils: { row, type } });
  }
  return { ...p, house: house.id, pav: pav.id, park: park.id, levels };
}
if (process.argv[1].endsWith("sample.mjs")) {
  const b = await chromium.launch(); const w = await person("sample test " + Date.now() % 1e6);
  const p = await villa(b, w, "Villa at Gomti Nagar"); const page = await open(b, w, p.id);
  console.log(p, JSON.stringify(await ask(page, "site_totals")));
  await page.screenshot({ path: process.argv[2] }); await b.close();
}
