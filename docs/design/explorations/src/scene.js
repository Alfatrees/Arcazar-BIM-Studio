import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FINISHES } from "./model.js";

const LOOK = {
  light: { sky: "#e6e8e7", ground: "#e6e8e7", plot: "#cdd8c4", road: "#c9cccb", ctx: "#eef0ef", edge: "#2a2d2c", glass: "#8fa9b5", slab: "#e7e5e0", int: "#f7f6f3", col: "#b3b3af", tree: "#9db291", sel: "#1a7f56", warn: "#b85a00", hemi: 2.1, sun: 2.3, line: "#7c817e" },
  dark: { sky: "#1f2121", ground: "#1f2121", plot: "#4c5848", road: "#434746", ctx: "#565b59", edge: "#0d0f0e", glass: "#51707f", slab: "#bdbab4", int: "#cfccc6", col: "#8b8b88", tree: "#6f8a66", sel: "#3ccb8f", warn: "#e8913a", hemi: 0.9, sun: 2.0, line: "#7f8582" },
};
const FLOOR = { living: "#d9c6a5", bed: "#d8cbb8", kitchen: "#c9cfcd", bath: "#b9c8cd", pass: "#dcd3c3", lobby: "#cfcfca", stair: "#c3c3be", park: "#b5b7b6" };
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

export class Scene {
  constructor(el, on) {
    this.el = el; this.on = on;
    const r = (this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping;
    el.append(r.domElement); r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, 1, 2500);
    this.hemi = new THREE.HemisphereLight("#ffffff", "#c9ccca", 1.6); this.sun = new THREE.DirectionalLight("#fff3df", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.normalBias = 0.05; Object.assign(this.sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 220 });
    this.s.add(this.hemi, this.sun, this.sun.target);
    this.g = new THREE.Group(); this.ghost = new THREE.Group(); this.site = new THREE.Group(); this.s.add(this.site, this.g, this.ghost);
    const c = (this.ctl = new OrbitControls(this.cam, r.domElement)); c.enableDamping = true; c.dampingFactor = 0.12; c.maxPolarAngle = Math.PI * 0.497; c.minDistance = 8; c.maxDistance = 1200; c.addEventListener("change", () => this.draw()); c.addEventListener("start", () => { this.fly = null; });
    this.az = -0.72; this.pol = 1.16; this.ins = { l: 0, r: 0, t: 0, b: 0 }; this.cur = { x: 0, y: 0 };
    let down; r.domElement.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY, e.pointerId]; });
    r.domElement.addEventListener("pointerup", (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) this.pick(e); down = null; });
    r.domElement.addEventListener("dblclick", () => this.fit());
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el);
    this.loop = this.loop.bind(this); this.dirty = true; this.raf = requestAnimationFrame(this.loop);
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.ctl.dispose(); this.r.dispose(); this.r.forceContextLoss?.(); this.r.domElement.remove(); }
  draw() { this.dirty = true; }
  size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; const firstTime = !this.w; this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; if (firstTime || !this.touched) this.fit(true); this.offset(true); this.draw(); }
  inset(i) { if (JSON.stringify(i) === JSON.stringify(this.ins)) return; this.ins = i; this.fit(!this.shown); this.draw(); }
  offset(now) { const x = (this.ins.r - this.ins.l) / 2, y = (this.ins.b - this.ins.t) / 2, k = now ? 1 : 0.22; this.cur.x += (x - this.cur.x) * k; this.cur.y += (y - this.cur.y) * k; const moving = Math.abs(x - this.cur.x) + Math.abs(y - this.cur.y) > 0.4; if (!moving) this.cur = { x, y }; this.cam.setViewOffset(this.w, this.h, this.cur.x, this.cur.y, this.w, this.h); return moving; }
  // Fit to what is visible: the building is framed inside the part no panel covers.
  fit(now, az = this.az, pol = this.pol, fov = this.cam.fov) {
    if (!this.d || !this.w) return;
    const { b } = this.m, c = new THREE.Vector3(b.x + b.w / 2, this.d.top / 2 - 0.6, -(b.y + b.d / 2));
    const fw = Math.max(80, this.w - this.ins.l - this.ins.r), fh = Math.max(80, this.h - this.ins.t - this.ins.b);
    const R = Math.hypot(b.w, b.d) * 0.5, vh = (this.d.top + b.parapet) * Math.sin(pol) + 2 * R * Math.cos(pol) * 0.92, vw = 2 * R;
    const unit = Math.max((vh * (fh < 480 ? 1.14 : 1.36)) / fh, (vw * 1.24) / fw), dist = (unit * this.h) / (2 * Math.tan((fov * Math.PI) / 360));
    this.go({ c, az, pol, dist, fov }, now);
  }
  go(to, now) {
    const o = this.cam.position.clone().sub(this.ctl.target), sp = new THREE.Spherical().setFromVector3(o);
    const from = { c: this.ctl.target.clone(), az: sp.theta, pol: sp.phi, dist: sp.radius, fov: this.cam.fov };
    let da = to.az - from.az; da -= Math.PI * 2 * Math.round(da / (Math.PI * 2)); to.az = from.az + da;
    this.fly = { from, to, t: now || matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0 }; if (now) this.step(); this.draw();
  }
  step() {
    const f = this.fly; if (!f) return; f.t = Math.min(1, f.t + 0.07); const k = 1 - Math.pow(1 - f.t, 3), mix = (a, b) => a + (b - a) * k, q = f.to, p = f.from;
    this.cam.fov = mix(p.fov, q.fov); const size = mix(p.dist * Math.tan((p.fov * Math.PI) / 360), q.dist * Math.tan((q.fov * Math.PI) / 360)), dist = size / Math.tan((this.cam.fov * Math.PI) / 360);
    this.ctl.target.lerpVectors(p.c, q.c, k); this.cam.position.setFromSpherical(new THREE.Spherical(dist, Math.max(0.0005, mix(p.pol, q.pol)), mix(p.az, q.az))).add(this.ctl.target);
    this.cam.far = dist * 3 + 400; this.cam.near = Math.max(0.5, dist / 60); this.cam.lookAt(this.ctl.target); this.cam.updateProjectionMatrix(); if (f.t >= 1) this.fly = null; this.dirty = true;
  }
  face(n) { const F = { front: [0, 1.5707], back: [Math.PI, 1.5707], right: [Math.PI / 2, 1.5707], left: [-Math.PI / 2, 1.5707], top: [0, 0.001], iso: [-0.72, 1.16] }[n]; this.fit(false, F[0], F[1], n === "iso" ? 26 : 3); }
  loop() {
    this.raf = requestAnimationFrame(this.loop); this.step(); this.ctl.update();
    if (!this.dirty || !this.w || !this.d) return; this.dirty = this.offset(false); this.cam.updateMatrixWorld();
    this.r.render(this.s, this.cam); this.shown = true; this.on.frame?.((x, y, z) => { const v = new THREE.Vector3(x, z, -y).project(this.cam); return [((v.x + 1) / 2) * this.w, ((1 - v.y) / 2) * this.h]; }, this.cam);
  }
  pick(e) {
    const b = this.r.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.cam);
    const hit = ray.intersectObjects([...this.g.children, ...this.site.children], false).find((h) => h.object.userData.id); this.on.pick(hit?.object.userData.id ?? null, e.shiftKey);
  }
  mat(key, make) { return ((this.mats ??= {})[key] ??= make()); }
  clear(g) { for (const o of [...g.children]) { g.remove(o); o.geometry?.dispose(); } }
  add(g, geo, color, id, o = {}) {
    const s = this.st, on = id && this.isSel(id), wf = s.style === "wireframe";
    const m = new THREE.Mesh(geo, this.mat([color, on, wf, o.op, o.glass, s.theme].join(), () => new THREE.MeshStandardMaterial({ color: on ? new THREE.Color(color).lerp(new THREE.Color(this.k.sel), 0.82) : color, roughness: o.glass ? 0.15 : 0.92, metalness: o.glass ? 0.25 : 0, transparent: wf || o.op !== undefined, opacity: wf ? 0.05 : o.op ?? 1, depthWrite: !(wf || o.op !== undefined), side: o.op !== undefined ? THREE.DoubleSide : THREE.FrontSide })));
    m.castShadow = !wf && o.cast !== false && o.op === undefined; m.receiveShadow = !wf; m.userData.id = id; g.add(m);
    if (o.edge !== false) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), this.mat(`l${on}${wf}${s.theme}${o.eop ?? ""}`, () => new THREE.LineBasicMaterial({ color: on ? this.k.sel : wf && s.theme === "dark" ? "#cfd4d1" : this.k.edge, transparent: true, opacity: on ? 1 : wf ? 0.6 : o.eop ?? 0.34 }))); g.add(l); }
    return m;
  }
  isSel(id) { const s = this.st.sel; if (!s) return false; if (s === id) return true; if (s.startsWith("level-")) return id.split("-")[1] === s.split("-")[1] && !id.startsWith("sketch"); return s.startsWith("all:") && id.startsWith(s.slice(4)); }
  update(st) {
    const themed = this.st?.theme !== st.theme; this.st = st; this.m = st.m; this.d = st.d; this.k = LOOK[st.theme]; if (themed) { for (const x of Object.values(this.mats ?? {})) x.dispose(); this.mats = {}; }
    const k = this.k; this.s.background = new THREE.Color(k.sky); this.hemi.intensity = k.hemi; this.sun.intensity = k.sun;
    // The sun, from the hour and the month at 26.8° north.
    const la = 0.468, de = 0.409 * Math.cos(((st.month - 6.7) / 12) * Math.PI * 2), ha = ((st.sun - 12) / 12) * Math.PI, al = Math.asin(Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(ha)), az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(de) * Math.cos(la)) - (st.m.site.north * Math.PI) / 180, up = Math.max(0.1, al), c = new THREE.Vector3(st.m.b.x + st.m.b.w / 2, 0, -(st.m.b.y + st.m.b.d / 2));
    this.sun.target.position.copy(c); this.sun.position.set(-Math.sin(az) * Math.cos(up), Math.sin(up), Math.cos(az) * Math.cos(up)).multiplyScalar(100).add(c); this.sun.color.set(al < 0.3 ? "#ffd9ae" : "#fffaf2"); if (al < 0) this.sun.intensity = 0.15;
    this.buildSite(); this.clear(this.g); this.build(this.g, st.m, st.d, false); this.clear(this.ghost); if (st.proposal) this.build(this.ghost, st.proposal.next, st.proposal.nd, true);
    const sig = [st.m.b.w, st.m.b.d, st.d.top, st.m.b.x, st.m.b.y].join(); if (this.sig && this.sig !== sig && !st.live) this.fit(); else if (!this.sig) this.fit(true); this.sig = sig; this.draw();
  }
  buildSite() {
    const { m, st, k } = this, g = this.site, S = m.site; this.clear(g); const H = st.hidden, flat = (w, d, x, y, z, col, id) => { const q = new THREE.PlaneGeometry(w, d); q.rotateX(-Math.PI / 2); q.translate(x + w / 2, z, -(y + d / 2)); const e = this.add(g, q, col, id, { edge: false, cast: false }); if (st.style === "wireframe") e.material.opacity = 0.35; return e; };
    const gr = new THREE.PlaneGeometry(3000, 3000); gr.rotateX(-Math.PI / 2); const gm = new THREE.Mesh(gr, this.mat("ground", () => new THREE.MeshBasicMaterial({ color: k.ground, toneMapped: false }))); gm.position.y = -0.06; g.add(gm);
    const sh = new THREE.Mesh(gr.clone(), this.mat("shadow", () => new THREE.ShadowMaterial({ opacity: 0.16 }))); sh.position.y = -0.05; sh.receiveShadow = true; g.add(sh);
    if (!H.site) flat(S.w, S.d, 0, 0, 0, k.plot, "plot");
    const line = (pts, col, dash) => { const q = new THREE.BufferGeometry().setFromPoints(pts.map(([x, y, z = 0.04]) => new THREE.Vector3(x, z, -y))); const l = new THREE.Line(q, dash ? new THREE.LineDashedMaterial({ color: col, dashSize: 0.8, gapSize: 0.45 }) : new THREE.LineBasicMaterial({ color: col })); if (dash) l.computeLineDistances(); g.add(l); };
    if (!H.site) { line([[0, 0], [S.w, 0], [S.w, S.d], [0, S.d], [0, 0]], st.sel === "plot" ? k.sel : k.line); const a = S.side, b = S.front, c = S.w - S.side, e = S.d - S.rear; line([[a, b], [c, b], [c, e], [a, e], [a, b]], k.sel, true);
      if (st.envelope || st.d.over.some((q) => q.k === "height")) { const z = 15 + m.b.plinth, col = st.d.over.length ? k.warn : k.sel; line([[a, b, z], [c, b, z], [c, e, z], [a, e, z], [a, b, z]], col, true); for (const [x, y] of [[a, b], [c, b], [c, e], [a, e]]) line([[x, y, 0], [x, y, z]], col, true); } }
    if (!H.context) { flat(150, S.road, -60, -S.road, -0.03, k.road); for (const [x, y, w, d, h] of [[-25, 12, 18, 16, 3.2], [S.w + 8, 10, 16, 18, 6.4], [-24, S.d + 8, 20, 13, 6.4], [2, S.d + 9, 18, 14, 3.2], [S.w + 8, S.d + 8, 16, 14, 6.4]]) this.add(g, box(w, h, d, x + w / 2, h / 2, -(y + d / 2)), k.ctx, null, { eop: 0.13, cast: false }); }
    if (!H.trees) { const t = [[2, 2.6, 1.5], [6.5, 2.2, 1.2], [S.w - 2.2, 2.8, 1.6], [S.w - 7, 2, 1.1], [1.6, S.d - 1.6, 1.2], [S.w - 1.6, S.d - 1.8, 1.4], [-4, 1, 1.7], [S.w + 3, 1.2, 1.5], [1.5, S.d / 2, 1]]; const gs = [], ts = []; for (const [x, y, r] of t) { const q = new THREE.IcosahedronGeometry(r, 1); q.scale(1, 1.15, 1); q.translate(x, r * 2, -y); gs.push(q); const c = new THREE.CylinderGeometry(0.08, 0.1, r * 1.4, 6); c.translate(x, r * 0.7, -y); ts.push(c); } this.add(g, mergeGeometries(gs), k.tree, null, { eop: 0.08 }); this.add(g, mergeGeometries(ts), k.line, null, { edge: false }); }
  }
  build(g, m, d, ghost) {
    const { st, k } = this, { b } = m, H = st.hidden, ox = b.x, oy = b.y, cut = st.lv, eT = d.eT, W = b.w, D = b.d;
    const add = (geo, col, id, o = {}) => { if (geo.index && geo.type === "ExtrudeGeometry") geo = geo.toNonIndexed(); geo.translate(ox, 0, -oy); if (!ghost) return this.add(g, geo, col, id, o); const e = new THREE.Mesh(geo, this.mat("ghost", () => new THREE.MeshBasicMaterial({ color: k.sel, transparent: true, opacity: 0.13, depthWrite: false }))); g.add(e, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), this.mat("ghostl", () => new THREE.LineBasicMaterial({ color: k.sel, transparent: true, opacity: 0.8 })))); };
    const B = (w, h, dd, x, y, z) => box(w, h, dd, x, z, -y); // plan axes: x, y north, z up; centred
    if (ghost) { d.levels.forEach((l) => add(B(W + eT, l.h, D + eT, W / 2, D / 2, l.z + l.h / 2))); return; }
    const main = FINISHES[b.finish], acc = FINISHES[b.accent], shown = (i) => cut === null || i <= cut;
    if (!H.slabs) add(B(W + 1, b.plinth, D + 1, W / 2, D / 2, b.plinth / 2 - 0.001), k.slab, "building", {});
    for (const l of d.levels) {
      if (!shown(l.i)) continue; const top = cut === l.i, h = l.h - m.slab.t;
      if (!H.slabs && l.i > 0) add(B(W + eT + 0.16, m.slab.t, D + eT + 0.16, W / 2, D / 2, l.z - m.slab.t / 2), k.slab, `slab-${l.i}`);
      if (!H.rooms && (top || H.wallsExt)) for (const r of d.rooms) if (r.i === l.i) add(B(r.w - 0.05, 0.03, r.d - 0.05, r.x + r.w / 2, r.y + r.d / 2, l.z + 0.02), m.floorFin[r.id] ? { "Vitrified tile": "#dedcd6", "Kota stone": "#8f9f92", Wood: "#b98d5e", Terrazzo: "#c9c4bb" }[m.floorFin[r.id]] : FLOOR[r.type], r.id, { edge: false, cast: false });
      for (const w of d.walls) {
        if (w.i !== l.i || (w.ext ? H.wallsExt : H.wallsInt)) continue; if (!w.ext && !top && !H.wallsExt && !(l.park)) continue;
        const wh = top ? Math.min(h, h) : h, dx = (w.b[0] - w.a[0]) / w.len, dy = (w.b[1] - w.a[1]) / w.len, e0 = w.ext && dy === 0 ? eT / 2 : 0, e1 = w.ext && dy !== 0 ? -eT / 2 : e0;
        const sh = new THREE.Shape([[-e1, 0], [w.len + e1, 0], [w.len + e1, wh], [-e1, wh]].map((p) => new THREE.Vector2(...p)));
        for (const q of w.ops) { const a = q.at - q.w / 2, c = q.at + q.w / 2, z0 = Math.max(0.001, q.sill), z1 = Math.min(wh - 0.02, q.sill + q.h); sh.holes.push(new THREE.Path([[a, z0], [a, z1], [c, z1], [c, z0]].map((p) => new THREE.Vector2(...p)))); }
        const place = (geo) => { geo.rotateY(Math.atan2(dy, dx)); geo.translate(w.a[0], l.z, -w.a[1]); return geo; };
        const ge = new THREE.ExtrudeGeometry(sh, { depth: w.t, bevelEnabled: false }); ge.translate(0, 0, -w.t / 2); const core = w.k.startsWith("core") || w.k === "W" || w.k === "E";
        add(place(ge), w.ext ? (core ? acc : main) : k.int, w.id, { eop: w.ext ? 0.34 : 0.28 });
        for (const q of w.ops) {
          const z1 = Math.min(wh - 0.02, q.sill + q.h), hh = z1 - q.sill;
          if (q.kind === "win" || q.glass) { if (H.windows) continue; add(place(box(q.w, hh, 0.03, q.at, q.sill + hh / 2, 0)), k.glass, q.id, { op: 0.55, glass: 1, eop: 0.5 });
            const n = Math.max(1, Math.round(q.w / 1)), f = [box(q.w, 0.05, 0.07, q.at, q.sill + 0.03, 0), box(q.w, 0.05, 0.07, q.at, z1 - 0.03, 0)]; for (let j = 0; j <= n; j++) f.push(box(0.05, hh, 0.07, q.at - q.w / 2 + 0.025 + (j * (q.w - 0.05)) / n, q.sill + hh / 2, 0)); add(place(mergeGeometries(f)), st.theme === "dark" ? "#3a3d3c" : "#4a4e4c", q.id, { edge: false });
          } else if (q.kind === "door" && !H.doors) { const e = box(q.w, hh, 0.05, q.w / 2, hh / 2, 0); if (q.k !== "lift") e.rotateY(0.9); e.translate(q.at - q.w / 2, 0, 0); add(place(e), "#a9825a", q.id, { eop: 0.4 }); }
        }
      }
      if (!H.columns && (l.park || top || st.ws === "Structure" || H.wallsExt)) for (const c of d.cols) if (c.i === l.i) add(B(m.col.w, h, m.col.d, c.x, c.y, l.z + h / 2), k.col, c.id);
      if (!H.balconies) for (const q of d.balcs) if (q.i === l.i) { add(B(q.w, 0.14, q.d, q.x + q.w / 2, q.y + q.d / 2, l.z - 0.07), k.slab, q.id); const r = m.rail.h, p = [B(q.w, 0.05, 0.05, q.x + q.w / 2, q.y + 0.04, l.z + r), B(0.05, 0.05, q.d, q.x + 0.03, q.y + q.d / 2, l.z + r), B(0.05, 0.05, q.d, q.x + q.w - 0.03, q.y + q.d / 2, l.z + r)], n = Math.round(q.w / 0.14), nd = Math.round(q.d / 0.14); for (let j = 0; j <= n; j++) p.push(B(0.018, r, 0.018, q.x + 0.03 + (j * (q.w - 0.06)) / n, q.y + 0.04, l.z + r / 2)); for (let j = 1; j < nd; j++) for (const x of [q.x + 0.03, q.x + q.w - 0.03]) p.push(B(0.018, r, 0.018, x, q.y + (j * q.d) / nd, l.z + r / 2)); add(mergeGeometries(p), "#4a4e4c", q.id, { edge: false }); }
      if (!H.stairs && (top || l.park)) { const n = Math.round(l.h / 0.165 / 2), run = 0.28, p = []; for (let j = 0; j < n; j++) { p.push(B(b.core / 2 - 0.25, (j + 1) * (l.h / 2 / n), run, d.fw + b.core * 0.27, d.y2 + 1.3 + j * run, l.z + ((j + 1) * (l.h / 2 / n)) / 2)); p.push(B(b.core / 2 - 0.25, l.h / 2 + (j + 1) * (l.h / 2 / n), run, d.fw + b.core * 0.73, d.y2 + 1.3 + (n - j) * run, l.z + (l.h / 2 + (j + 1) * (l.h / 2 / n)) / 2)); } add(mergeGeometries(p), k.slab, `stair-${l.i}`, { eop: 0.2 }); }
    }
    if (cut === null && !H.roof) {
      const z = d.top; add(B(W + eT + 0.16, m.slab.t, D + eT + 0.16, W / 2, D / 2, z - m.slab.t / 2), k.slab, `slab-${b.floors}`);
      if (b.parapet > 0.05) { const t = 0.15, p = b.parapet; for (const [w, dd, x, y] of [[W + eT, t, W / 2, 0], [W + eT, t, W / 2, D], [t, D - t, 0, D / 2], [t, D - t, W, D / 2]]) add(B(w, p, dd, x, y, z + p / 2), main, `slab-${b.floors}`); }
      add(B(b.core + 0.3, 2.5, D - d.y2 + 0.1, d.fw + b.core / 2, d.y2 + (D - d.y2) / 2, z + 1.25), acc, `slab-${b.floors}`); add(B(2.2, 1.3, 1.6, d.fw + b.core / 2, d.y2 + 1.4, z + 3.15), k.col, `slab-${b.floors}`);
      const sp = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const q = box(1.9, 0.05, 1.1, 0, 0, 0); q.rotateX(0.42); q.translate(1.9 + i * 2.05, z + 0.55, -(2.2 + j * 2)); sp.push(q); } if (d.fw > 8) add(mergeGeometries(sp), "#33475a", null, { eop: 0.4 });
    }
    m.sketches.forEach((s) => { const e = B(s.w, s.h, s.d, s.x + s.w / 2 - ox, s.y + s.d / 2 - oy, s.h / 2); add(e, "#c9b48d", s.id, { op: 0.6 }); });
  }
}
