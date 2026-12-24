// The sample building. One small parametric model; the plan, the 3D view, the checks and the
// quantities are all derived from it. In the application this is the work of the Rust core:
// nothing here is meant to be reused, only the way the screens talk to it.

const plaster = (n) => ({ n, t: 12, rate: 38, of: "m²" });
export const WALL_TYPES = {
  "Burnt clay brick, one brick": [plaster("Plaster, outside"), { n: "Clay brick", t: 230, rate: 6900, of: "m³" }, plaster("Plaster, inside")],
  "AAC block": [plaster("Plaster, outside"), { n: "AAC block", t: 200, rate: 5200, of: "m³" }, plaster("Skim, inside")],
  "Cast-in-place RCC wall": [{ n: "Concrete M30", t: 200, rate: 9800, of: "m³" }, plaster("Putty, inside")],
  "Cavity wall": [{ n: "Brick, outer leaf", t: 115, rate: 6900, of: "m³" }, { n: "Cavity", t: 50, rate: 0, of: "m³" }, { n: "Insulation", t: 50, rate: 5400, of: "m³" }, { n: "Block, inner leaf", t: 100, rate: 5200, of: "m³" }, plaster("Plaster, inside")],
  "Rat-trap bond brick": [{ n: "Brick on edge", t: 230, rate: 5100, of: "m³" }, plaster("Plaster, inside")],
};
export const FINISHES = { "White plaster": "#f1efea", "Exposed brick": "#b5715a", Sandstone: "#d6bd97", "Fair-faced concrete": "#b9b9b5", "Lime render, grey": "#cfd3d1" };

export const START = {
  site: { w: 30, d: 40, road: 12, front: 6, rear: 3, side: 3, north: 0, lat: 26.8467, lng: 80.9998, address: "Vipin Khand, Gomti Nagar, Lucknow" },
  b: { x: 4, y: 9, w: 22, d: 17, floors: 4, fh: 3, plinth: 0.6, parapet: 1, balc: 1.5, core: 4.2, ground: "Homes", finish: "White plaster", accent: "Exposed brick" },
  lh: {}, ln: {},
  win: { w: 1.8, h: 1.5, sill: 0.9 }, winO: {},
  door: { w: 0.9, h: 2.1 }, bdoor: { w: 3.2, h: 2.3 },
  ext: { type: "Burnt clay brick, one brick", layers: WALL_TYPES["Burnt clay brick, one brick"] },
  int: { t: 0.115 }, slab: { t: 0.15, finish: 50 }, col: { w: 0.3, d: 0.45 }, rail: { h: 1.05 },
  roomNames: {}, floorFin: {},
  prog: [
    { n: "Living and dining", k: "living", c: 8, a: 60 }, { n: "Kitchen", k: "kitchen", c: 8, a: 12 },
    { n: "Bedroom", k: "bed", c: 16, a: 24 }, { n: "Bathroom", k: "bath", c: 16, a: 5 },
    { n: "Lobby and lift", k: "lobby", c: 4, a: 45 }, { n: "Stair", k: "stair", c: 4, a: 22 },
  ],
  sketches: [], locks: {}, src: { "site.front": "Rule", "site.rear": "Rule", "site.side": "Rule" },
  fx: { "b.x": "(plotW - width) / 2" },
};

export const get = (o, p) => p?.split(".").reduce((a, k) => a?.[k], o);
export function put(o, p, v) {
  const [k, ...rest] = p.split(".");
  const c = Array.isArray(o) ? [...o] : { ...o };
  if (rest.length) c[k] = put(o?.[k] ?? {}, rest.join("."), v);
  else if (v === undefined) delete c[k];
  else c[k] = v;
  return c;
}

// Formulas: a parameter may be driven by others, such as (plotW - width) / 2.
export const NAMES = { plotW: "site.w", plotD: "site.d", road: "site.road", front: "site.front", rear: "site.rear", side: "site.side", width: "b.w", depth: "b.d", floors: "b.floors", floorHeight: "b.fh", x: "b.x", y: "b.y", balcony: "b.balc", windowW: "win.w", windowH: "win.h", sill: "win.sill" };
export function evaluate(text, m) {
  const t = String(text).replace(/^=/, "").match(/\d*\.?\d+|[a-zA-Z]+|[-+*/()]/g) ?? [];
  let i = 0;
  const atom = () => {
    const k = t[i++];
    if (k === "(") { const v = sum(); if (t[i++] !== ")") throw 0; return v; }
    if (k === "-") return -atom();
    if (/^[\d.]/.test(k ?? "")) return +k;
    if (NAMES[k]) return get(m, NAMES[k]);
    throw 0;
  };
  const prod = () => { let v = atom(); while (t[i] === "*" || t[i] === "/") v = t[i++] === "*" ? v * atom() : v / atom(); return v; };
  const sum = () => { let v = prod(); while (t[i] === "+" || t[i] === "-") v = t[i++] === "+" ? v + prod() : v - prod(); return v; };
  try { const v = sum(); return i === t.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
export function settle(m) {
  for (const [p, f] of Object.entries(m.fx)) { const v = evaluate(f, m); if (v !== null) m = put(m, p, Math.round(v * 1000) / 1000); }
  return m;
}

export const LEVEL = (m, i) => m.ln[i] ?? (i === 0 ? "Ground" : `Level ${i}`);
export const extT = (m) => m.ext.layers.reduce((a, l) => a + l.t, 0) / 1000;

export function derive(m) {
  const { b } = m, W = b.w, D = b.d, cw = b.core, fw = (W - cw) / 2;
  const y1 = 0.44 * D, y2 = 0.66 * D, ym = (y1 + y2) / 2, eT = extT(m), iT = m.int.t;
  const levels = [], rooms = [], walls = [], cols = [], balcs = [], slabs = [];
  let z = b.plinth;
  for (let i = 0; i < b.floors; i++) {
    const h = m.lh[i] ?? b.fh;
    levels.push({ i, z, h, name: LEVEL(m, i), park: i === 0 && b.ground === "Parking" });
    z += h;
  }
  const top = z;
  for (const { i, h, park } of levels) {
    slabs.push({ id: `slab-${i}`, i });
    const X = [0, fw / 2, fw, fw + cw, fw + cw + fw / 2, W], Y = [0, y1, y2, D];
    X.forEach((x, a) => Y.forEach((y, c) => {
      const cx = Math.min(Math.max(x, m.col.w / 2 - eT / 2), W - m.col.w / 2 + eT / 2), cy = Math.min(Math.max(y, m.col.d / 2 - eT / 2), D - m.col.d / 2 + eT / 2);
      cols.push({ id: `col-${i}-${"ABCDEF"[a]}${c + 1}`, i, x: cx, y: cy });
    }));
    const room = (k, name, x, y, w, d, type = k) => rooms.push({ id: `room-${i}-${k}`, i, type, name: m.roomNames[`room-${i}-${k}`] ?? name, x, y, w, d, area: Math.max(0, w - iT) * Math.max(0, d - iT) });
    const wall = (k, a, c, ext, ops = [], t) => walls.push({ id: `wall-${i}-${k}`, i, a, b: c, ext, t: t ?? (ext ? eT : iT), k,
      len: Math.hypot(c[0] - a[0], c[1] - a[1]), ops: ops.map((o) => ({ ...o, id: `${o.kind}-${i}-${o.k}` })) });
    const win = (k, at, max) => { const id = `win-${i}-${k}`, o = m.winO[id] ?? {}; const s = o.sill ?? m.win.sill;
      return { k, kind: "win", at, w: Math.min(o.w ?? m.win.w, max - 0.5), h: Math.min(o.h ?? m.win.h, h - s - 0.3), sill: s }; };
    const door = (k, at, w = m.door.w, dh = m.door.h) => ({ k, kind: "door", at, w, h: Math.min(dh, h - 0.3), sill: 0 });

    // The core: lobby, lift and stair, on every level.
    room("lobby", "Lobby", fw, 0, cw, y2); room("stair", "Stair", fw, y2, cw, D - y2);
    wall("core-back", [fw, y2], [fw + cw, y2], false, [door("stair", cw * 0.5, 1.2)], 0.2);
    wall("lift-a", [fw + 0.1, y2 - 2.1], [fw + 2.1, y2 - 2.1], false, [{ k: "lift", kind: "door", at: 1, w: 0.9, h: 2.1, sill: 0 }], 0.15);
    wall("lift-b", [fw + 2.1, y2 - 2.1], [fw + 2.1, y2], false, [], 0.15);
    if (park) {
      wall("core-l", [fw, 0], [fw, D], false, [door("p-l", y1 * 0.5, 1.2)], 0.2);
      wall("core-r", [fw + cw, 0], [fw + cw, D], false, [door("p-r", y1 * 0.5, 1.2)], 0.2);
      room("park-l", "Parking", 0, 0, fw, D, "park"); room("park-r", "Parking", fw + cw, 0, fw, D, "park");
      continue;
    }
    wall("core-l", [fw, 0], [fw, D], false, [door("flat-l", y1 * 0.78, 1.05)], 0.2);
    wall("core-r", [fw + cw, 0], [fw + cw, D], false, [door("flat-r", y1 * 0.78, 1.05)], 0.2);
    const bd = Math.min(m.bdoor.w, fw - 1.6), bal = (k, at) => ({ k, kind: "win", big: 1, at, w: bd, h: Math.min(m.bdoor.h, h - 0.35), sill: 0.02 });
    wall("S", [0, 0], [W, 0], true, [bal("s-l", fw / 2), i === 0 ? { k: "main", kind: "door", at: W / 2, w: 1.8, h: 2.4, sill: 0, glass: 1 } : { k: "s-c", kind: "win", big: 1, at: W / 2, w: cw - 1.4, h: h - 0.9, sill: 0.4 }, bal("s-r", W - fw / 2)]);
    wall("N", [0, D], [W, D], true, [win("n-1", fw * 0.27, fw * 0.54), win("n-2", fw * 0.77, fw * 0.46), { k: "n-c", kind: "win", big: 1, at: W / 2, w: 1.4, h: h - 1.2, sill: 0.6 }, win("n-3", W - fw * 0.77, fw * 0.46), win("n-4", W - fw * 0.27, fw * 0.54)]);
    const side = (s) => [win(`${s}-1`, y1 / 2, y1), win(`${s}-2`, ym, y2 - y1), win(`${s}-3`, (y2 + D) / 2, D - y2)];
    wall("W", [0, 0], [0, D], true, side("w")); wall("E", [W, 0], [W, D], true, side("e"));
    for (const s of ["l", "r"]) {
      const x = (v) => (s === "l" ? v : W - v), R = (k, n, p, y, q, y9, t) => room(`${k}-${s}`, n, Math.min(x(p), x(q)), y, Math.abs(q - p), y9 - y, t);
      R("living", "Living and dining", 0, 0, fw, y1, "living"); R("kitchen", "Kitchen", 0, y1, fw * 0.4, y2, "kitchen");
      R("pass", "Passage", fw * 0.4, y1, fw * 0.64, y2, "pass"); R("bath1", "Bath", fw * 0.64, y1, fw, ym, "bath"); R("bath2", "Bath, attached", fw * 0.64, ym, fw, y2, "bath");
      R("bed1", "Bedroom 1", 0, y2, fw * 0.54, D, "bed"); R("bed2", "Bedroom 2", fw * 0.54, y2, fw, D, "bed");
      const w = (k, p, q, ops) => { const a = [x(p[0]), p[1]], c = [x(q[0]), q[1]]; wall(`${k}-${s}`, a, c, false, ops.map((o) => ({ ...o, k: `${o.k}-${s}` }))); };
      w("i1", [0, y1], [fw, y1], [door("kit", fw * 0.2), { ...door("pas", fw * 0.52, 1.3, 2.4), kind: "open" }]);
      w("i2", [0, y2], [fw, y2], [door("b1", fw * 0.47), door("b2", fw * 0.6), door("ba2", fw * 0.86, 0.75)]);
      w("i3", [fw * 0.4, y1], [fw * 0.4, y2], []); w("i4", [fw * 0.64, y1], [fw * 0.64, y2], [door("ba1", (ym - y1) / 2, 0.75)]);
      w("i5", [fw * 0.64, ym], [fw, ym], []); w("i6", [fw * 0.54, y2], [fw * 0.54, D], []);
      if (i > 0 && b.balc > 0.2) balcs.push({ id: `balc-${i}-${s}`, i, x: s === "l" ? 0.5 : W - fw + 0.3, y: -b.balc, w: fw - 0.8, d: b.balc });
    }
  }
  const foot = W * D, homes = levels.filter((l) => !l.park).length, built = foot * homes, plot = m.site.w * m.site.d;
  const height = levels.reduce((a, l) => a + l.h, 0);
  const s = m.site, set = { front: b.y, rear: s.d - b.y - D, left: b.x, right: s.w - b.x - W };
  const lim = (k, label, val, max, unit, kind, clause, fix) => ({ k, label, val, max, unit, kind, clause, fix, over: kind === "max" ? val > max + 1e-6 : val < max - 1e-6 });
  const checks = [
    lim("coverage", "Ground coverage", foot, plot * 0.4, "m²", "max", "3.2.4", { "b.d": (plot * 0.4) / W }),
    lim("far", "Built-up area", built, plot * 1.5, "m²", "max", "3.3.1", { "b.floors": Math.floor((plot * 1.5) / foot) + levels.length - homes }),
    lim("height", "Height", height, 15, "m", "max", "3.4.2", { "b.fh": Math.max(2.75, Math.floor((15 / b.floors) * 20) / 20) }),
    lim("front", "Front setback", set.front, s.front, "m", "min", "3.1.1", { "b.y": s.front }),
    lim("rear", "Rear setback", set.rear, s.rear, "m", "min", "3.1.2", { "b.y": s.d - s.rear - D }),
    lim("sides", "Side setbacks", Math.min(set.left, set.right), s.side, "m", "min", "3.1.3", { "b.w": s.w - 2 * s.side }),
    lim("balc", "Balcony projection", b.balc, 1.5, "m", "max", "3.5.1", { "b.balc": 1.5 }),
  ];
  // Quantities, measured from the derived parts, never typed in.
  let ga = 0, op = 0, ig = 0, wins = 0, doors = 0, wa = 0;
  for (const w of walls) {
    const h = levels[w.i].h - m.slab.t, o = w.ops.reduce((a, q) => a + q.w * q.h, 0);
    if (w.ext) { ga += w.len * h; op += o; } else ig += w.len * h - o;
    for (const q of w.ops) q.kind === "win" ? (wins++, (wa += q.w * q.h)) : q.kind === "door" && doors++;
  }
  const net = ga - op, conc = foot * (levels.length + 1) * m.slab.t + cols.length * m.col.w * m.col.d * b.fh, bal = balcs.reduce((a, q) => a + q.w * q.d, 0);
  const boq = [
    ...m.ext.layers.map((l, k) => ({ trade: "External walls", n: l.n, q: l.of === "m³" ? (net * l.t) / 1000 : net, u: l.of, r: l.rate, f: l.of === "m³" ? "(wall area − openings) × thickness" : "wall area − openings", ids: "wall-ext", path: `ext.layers.${k}.t` })),
    { trade: "Internal walls", n: "Half-brick partition", q: ig, u: "m²", r: 980, f: "length × height − openings", ids: "wall-int" },
    { trade: "Concrete", n: "RCC M25, slabs and columns", q: conc, u: "m³", r: 8900, f: "slabs + columns", ids: "slab" },
    { trade: "Concrete", n: "Reinforcement, 110 kg per m³", q: conc * 0.11, u: "t", r: 71000, f: "concrete × 0.110", ids: "slab" },
    { trade: "Openings", n: "Windows and glazed doors", q: wa, u: "m²", r: 7800, f: `${wins} units, width × height`, ids: "win" },
    { trade: "Openings", n: "Doors", q: doors, u: "no.", r: 11500, f: "count", ids: "door" },
    { trade: "Finishes", n: "Floor finish, vitrified tile", q: rooms.filter((r) => r.type !== "park").reduce((a, r) => a + r.area, 0), u: "m²", r: 1150, f: "room areas", ids: "room" },
    { trade: "Finishes", n: "Railing", q: balcs.reduce((a, q) => a + q.w + 2 * q.d, 0), u: "m", r: 3200, f: "open sides of balconies", ids: "balc" },
  ];
  const cost = boq.reduce((a, l) => a + l.q * l.r, 0);
  return { levels, rooms, walls, cols, balcs, slabs, top, foot, built, plot, height, set, checks, over: checks.filter((c) => c.over), boq, cost, bal, fw, y1, y2, ym, eT, iT, far: built / plot, cov: foot / plot };
}

export const f2 = (v) => (Number.isFinite(v) ? v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "–");
export const f1 = (v) => v.toLocaleString("en-IN", { maximumFractionDigits: 1 });
export const lakh = (v) => (v >= 1e7 ? `₹${(v / 1e7).toFixed(2)} crore` : `₹${(v / 1e5).toFixed(1)} lakh`);

// What a selection is called, and every parameter it carries. This one list feeds the inspector,
// the sizes written on the model, the command line and the assistant.
const P = (path, label, unit, min, max, step, more = {}) => ({ path, label, unit, min, max, step, ...more });
const choice = (path, label, options) => ({ path, label, options });
export function describe(id, m, d) {
  const [kind, lv, ...rest] = id.split("-"), i = +lv, L = d.levels[i], at = L ? L.name : "";
  const shape = [P("b.w", "Width", "m", 12, 28, 0.1, { lim: { v: m.site.w - 2 * m.site.side, t: "side setbacks" } }), P("b.d", "Depth", "m", 10, 31, 0.1, { lim: { v: (d.plot * 0.4) / m.b.w, t: "40% coverage" } }),
    P("b.floors", "Floors", "", 1, 8, 1, { lim: { v: Math.min(Math.floor(15 / m.b.fh), Math.floor((d.plot * 1.5) / d.foot) + (m.b.ground === "Parking" ? 1 : 0)), t: "height and built-up area" } }),
    P("b.fh", "Floor to floor", "m", 2.4, 4.5, 0.05, { lim: { v: 15 / m.b.floors, t: "15 m height" } })];
  if (kind === "building") return { title: "Building A", sub: `${m.b.floors} floors, ${f1(d.height)} m high`, icon: "block", groups: [
    { t: "Size", rows: shape },
    { t: "Position on the plot", rows: [P("b.x", "From the left side", "m", 0, 18, 0.1), P("b.y", "From the road side", "m", 0, 23, 0.1, { lim: { v: m.site.front, t: "front setback", min: 1 } })] },
    { t: "Vertical", rows: [P("b.plinth", "Plinth", "m", 0, 1.5, 0.05), P("b.parapet", "Parapet", "m", 0, 1.5, 0.05), choice("b.ground", "Ground floor", ["Homes", "Parking"])] },
    { t: "Make-up", rows: [P("b.core", "Core width", "m", 3, 6, 0.1), P("b.balc", "Balcony depth", "m", 0, 2.5, 0.05, { lim: { v: 1.5, t: "1.5 m projection" } }), choice("b.finish", "Main finish", Object.keys(FINISHES)), choice("b.accent", "Core and end finish", Object.keys(FINISHES))] }] };
  if (kind === "plot") return { title: "Plot", sub: `${f2(d.plot)} m², road ${m.site.road} m`, icon: "trace", groups: [
    { t: "Boundary", rows: [P("site.w", "Width along the road", "m", 15, 60, 0.1), P("site.d", "Depth", "m", 20, 80, 0.1), P("site.road", "Road width", "m", 6, 30, 0.5), P("site.north", "North", "°", -180, 180, 1)] },
    { t: "Setbacks, from the rule sheet", rows: [P("site.front", "Front", "m", 0, 12, 0.1), P("site.rear", "Rear", "m", 0, 9, 0.1), P("site.side", "Sides", "m", 0, 9, 0.1)] }] };
  if (kind === "level" && L) return { title: at, sub: `${f2(d.foot)} m², +${f2(L.z)} m`, icon: "level", groups: [
    { t: "This level", rows: [P(`lh.${i}`, "Floor to floor", "m", 2.4, 4.5, 0.05, { base: "b.fh" }), ...(i === 0 ? [choice("b.ground", "Use", ["Homes", "Parking"])] : [])] },
    { t: "All levels", rows: [shape[2], shape[3], P("slab.t", "Slab thickness", "m", 0.1, 0.3, 0.005)] }] };
  if (kind === "win") { const one = !["s", "n"].includes(rest[0]) || /[0-9]/.test(rest[1] ?? "");
    if (!one) return { title: "Glazed opening", sub: at, icon: "window", groups: [{ t: "All glazed doors", rows: [P("bdoor.w", "Width", "m", 1.2, 5, 0.1), P("bdoor.h", "Height", "m", 2, 2.7, 0.05)] }, { t: "Balcony", rows: [P("b.balc", "Depth", "m", 0, 2.5, 0.05, { lim: { v: 1.5, t: "1.5 m projection" } }), P("rail.h", "Railing height", "m", 0.9, 1.4, 0.05)] }] };
    return { title: `Window W1`, sub: `${at}, bay ${rest.join("").toUpperCase()}`, icon: "window", scope: { id, one: `winO.${id}`, all: "win" }, groups: [
      { t: "Size", rows: [P("w", "Width", "m", 0.6, 3.6, 0.05), P("h", "Height", "m", 0.4, 2.4, 0.05), P("sill", "Sill height", "m", 0, 1.8, 0.05)] }] }; }
  if (kind === "door") return { title: "Door D1", sub: at, icon: "door", groups: [{ t: "All doors of this type", rows: [P("door.w", "Width", "m", 0.7, 1.5, 0.05, { lim: { v: 0.9, t: "0.9 m clear width", min: 1 } }), P("door.h", "Height", "m", 2, 2.7, 0.05)] }] };
  if (kind === "wall") { const w = d.walls.find((q) => q.id === id); if (!w) return null;
    if (!w.ext) return { title: "Internal wall", sub: `${at}, ${f2(w.len)} m long`, icon: "wall", groups: [{ t: "All partitions", rows: [P("int.t", "Thickness", "m", 0.075, 0.23, 0.005)] }] };
    return { title: "External wall", sub: `${at}, ${{ S: "road", N: "rear", E: "right", W: "left" }[w.k]} side, ${f2(w.len)} m long`, icon: "wall", layers: true, groups: [
      { t: "Type", rows: [choice("ext.type", "Wall type", Object.keys(WALL_TYPES)), choice("b.finish", "Finish", Object.keys(FINISHES))] },
      { t: "Layers, outside to inside", rows: m.ext.layers.map((l, k) => P(`ext.layers.${k}.t`, l.n, "mm", 5, 400, 1, { layer: k })) }] }; }
  if (kind === "room") { const r = d.rooms.find((q) => q.id === id); if (!r) return null;
    return { title: r.name, sub: `${at}, ${f2(r.area)} m²`, icon: "room", rename: id, facts: [["Area", `${f2(r.area)} m²`], ["Inside size", `${f2(r.w - d.iT)} × ${f2(r.d - d.iT)} m`], ["Programme row", m.prog.find((q) => q.k === r.type)?.n ?? "None"]], groups: [{ t: "Finish", rows: [choice(`floorFin.${id}`, "Floor", ["Vitrified tile", "Kota stone", "Wood", "Terrazzo"])] }, { t: "Driven by the building", rows: shape.slice(0, 2) }] }; }
  if (kind === "slab") return { title: i === m.b.floors ? "Roof slab" : "Floor slab", sub: L ? at : "Roof", icon: "slab", groups: [{ t: "All slabs", rows: [P("slab.t", "Thickness", "m", 0.1, 0.3, 0.005), P("slab.finish", "Floor finish", "mm", 10, 120, 5)] }, { t: "Edge", rows: [P("b.parapet", "Parapet", "m", 0, 1.5, 0.05)] }] };
  if (kind === "col") return { title: `Column ${rest[0]}`, sub: at, icon: "column", groups: [{ t: "All columns", rows: [P("col.w", "Width", "m", 0.23, 0.9, 0.01), P("col.d", "Depth", "m", 0.23, 1.2, 0.01)] }] };
  if (kind === "balc") return { title: "Balcony", sub: at, icon: "railing", groups: [{ t: "All balconies", rows: [P("b.balc", "Depth", "m", 0, 2.5, 0.05, { lim: { v: 1.5, t: "1.5 m projection" } }), P("rail.h", "Railing height", "m", 0.9, 1.4, 0.05)] }] };
  if (kind === "sketch") { const k = m.sketches.findIndex((q) => q.id === id), s = m.sketches[k]; if (!s) return null;
    return { title: s.name, sub: `Sketch, ${f2(s.w * s.d)} m²`, icon: "box", sketch: id, groups: [{ t: "Size", rows: [P(`sketches.${k}.w`, "Width", "m", 1, 30, 0.1), P(`sketches.${k}.d`, "Depth", "m", 1, 40, 0.1), P(`sketches.${k}.h`, "Height", "m", 0.5, 20, 0.1)] }] }; }
  return null;
}

// Three massing options, each only a different set of the same parameters.
export const OPTIONS = [
  { id: "long", name: "Broad, four floors", why: "Shallow plan, so every living room gets cross ventilation.", set: { "b.w": 24, "b.d": 15, "b.floors": 4, "b.y": 9 } },
  { id: "slim", name: "Slim, five floors", why: "Smaller footprint and a deeper front garden.", set: { "b.w": 20, "b.d": 16, "b.floors": 5, "b.y": 12 } },
  { id: "stilt", name: "Parking below, four floors of homes", why: "Cars leave the garden. Uses the most of what is allowed.", set: { "b.w": 22, "b.d": 17, "b.floors": 5, "b.ground": "Parking", "b.y": 9 } },
];
export const withSet = (m, set) => settle(Object.entries(set).reduce((a, [p, v]) => put(a, p, v), m));

// The assistant of the prototype: a few plain phrases, read by code. It only chooses parameters.
export function ask(text, m, d) {
  const t = text.toLowerCase(), nums = [...t.matchAll(/\d+(\.\d+)?/g)].map((q) => [+q[0], q.index]), num = (...w) => { const at = w.map((q) => t.indexOf(q)).find((q) => q >= 0) ?? 0; return nums.length ? nums.reduce((a, q) => (Math.abs(q[1] - at) < Math.abs(a[1] - at) ? q : a))[0] : NaN; }, has = (...w) => w.some((q) => t.includes(q)), S = {};
  const mm = (v) => (v > 50 ? v / 1000 : v);
  if (has("option", "alternative", "arrangement")) return { open: "compare", say: "Three arrangements are ready to compare. Your design has not changed." };
  if (has("report")) return { open: "reports", say: "The feasibility report is ready to make from the present design." };
  if (/^(what|how|which|why|is |are )/.test(t)) {
    if (has("cost")) return { say: `About ${lakh(d.cost)} at the sample rates, or ₹${f1(d.cost / d.built)} per m². Every line is in Quantities.`, open: "quant" };
    if (has("far", "built", "area")) return { say: `Built-up area is ${f2(d.built)} m² of ${f2(d.plot * 1.5)} m² allowed. The ratio is ${f2(d.far)}.`, open: "rules" };
    return { say: d.over.length ? `${d.over.map((c) => c.label).join(" and ")} ${d.over.length > 1 ? "are" : "is"} outside the limit.` : "No breach found in the 7 limits checked.", open: "rules" };
  }
  if (has("fit the rule", "fix", "within the rule", "within the limit")) { if (!d.over.length) return { say: "No breach found in the 7 limits checked, so nothing needs to change." }; let q = m; for (let k = 0; k < 4; k++) for (const c of derive(q).over) { Object.assign(S, c.fix); q = withSet(m, S); } }
  const fit = (p, v, a, z) => { S[p] = Math.min(z, Math.max(a, v)); }; let n;
  if (has("window")) { n = num("window"); const w = !has("tall", "high", "height", "sill"); if (n) S[has("sill") ? "win.sill" : w ? "win.w" : "win.h"] = mm(n); else if (has("wider", "bigger", "larger")) S["win.w"] = Math.round((m.win.w + 0.4) * 20) / 20; else if (has("smaller", "narrower")) S["win.w"] = Math.round((m.win.w - 0.4) * 20) / 20; }
  else if (has("balcon")) S["b.balc"] = (n = num("balcon")) ? mm(n) : has("no ", "remove") ? 0 : m.b.balc + 0.3;
  else if (has("floor height", "floor to floor", "storey height") && (n = num("height", "floor to floor"))) fit("b.fh", mm(n), 2.4, 4.5);
  else if (has("floor", "storey", "story", "level")) { n = num("floor", "storey", "story", "level"); if (has("add")) S["b.floors"] = m.b.floors + (n || 1); else if (has("remove", "less", "fewer")) S["b.floors"] = Math.max(1, m.b.floors - (n || 1)); else if (n) S["b.floors"] = Math.round(n); if (S["b.floors"]) fit("b.floors", S["b.floors"], 1, 8); }
  if (has("wide", "width") && !has("window") && (n = num("wide", "width"))) fit("b.w", n, 12, 28); if (has("deep", "depth") && !has("balcon") && (n = num("deep", "depth"))) fit("b.d", n, 10, 31);
  if (has("parking", "stilt")) S["b.ground"] = has("no ", "remove") ? "Homes" : "Parking";
  for (const [w, v] of [["brick", "Exposed brick"], ["stone", "Sandstone"], ["concrete", "Fair-faced concrete"], ["white", "White plaster"], ["plaster", "White plaster"]]) if (has(w) && !has("wall type")) { S["b.finish"] = v; break; }
  if (!Object.keys(S).length) return { say: "This prototype understands sizes, floors, windows, balconies, finishes, parking, options and rules. Try one of these." };
  return propose(S, m, d, text);
}
const LABEL = { "b.w": "Width", "b.d": "Depth", "b.floors": "Floors", "b.fh": "Floor to floor", "b.balc": "Balcony depth", "b.y": "Distance from the road side", "b.x": "Distance from the left side", "b.finish": "Main finish", "b.ground": "Ground floor", "win.w": "Window width, all W1", "win.h": "Window height, all W1", "win.sill": "Sill height, all W1" };
export const labelOf = (p) => LABEL[p] ?? p;
export function propose(S, m, d, text) {
  const blocked = Object.keys(S).filter((p) => m.locks[p]); for (const p of blocked) delete S[p];
  for (const p in S) if (S[p] === get(m, p)) delete S[p];
  if (!Object.keys(S).length) return { say: blocked.length ? `${blocked.map(labelOf).join(", ")} ${blocked.length > 1 ? "are" : "is"} locked, so nothing changed. Unlock it to let the assistant change it.` : "The design already has that." };
  const next = withSet(m, S), nd = derive(next);
  return { proposal: { title: text, next, nd, set: S, blocked, changes: Object.entries(S).map(([p, v]) => [labelOf(p), get(m, p), v]),
    worse: nd.over.filter((c) => !d.checks.find((q) => q.k === c.k).over), better: d.over.filter((c) => !nd.checks.find((q) => q.k === c.k).over),
    figs: [["Built-up area", f2(d.built), f2(nd.built), "m²"], ["Height", f2(d.height), f2(nd.height), "m"], ["Cost, sample rates", lakh(d.cost), lakh(nd.cost), ""]] } };
}
