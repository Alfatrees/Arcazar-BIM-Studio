// The drawing: plan and 3D as SVG from the same coordinates.
const V = { plan: null, d3: null };
const pts = (p) => p.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ");
const WET = /toilet|powder|kitchen|utility/;
const vis = (k) => (S.solo ? S.solo === k || (S.solo === "elements" && (k === "rooms" || k === "grid")) : S.layers[k]);

function regions() {
  const W = innerWidth, H = innerHeight, two = S.view === "both";
  return { plan: S.view === "3d" ? null : { x: 0, w: two ? Math.round(W / 2) : W }, d3: S.view === "plan" ? null : { x: two ? Math.round(W / 2) : 0, w: two ? W - Math.round(W / 2) : W }, H };
}
function safe(r, first) { // the part of a window nothing stands on
  const hide = S.shown === "view", wall = hide || !first ? 12 : 68 + (S.held && S.panel ? $("#panel")?.offsetWidth || 304 : 0), top = hide ? 40 : first ? $("#head").offsetHeight + 6 : $("#views").offsetHeight + 6;
  return { l: wall + 14, t: top + 6, r: r.w - 14, b: innerHeight - (hide ? 20 : (S.block ? $("#block").offsetHeight : 40) + 8) };
}
function fitPlan() {
  const r = regions().plan; if (!r) { V.plan = null; return; }
  const p = doc().plot || [[0, 0], [24, 0], [24, 30], [0, 30]], xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 2.4, y1 = Math.max(...ys) + 1, a = safe(r, true);
  const s = Math.min((a.r - a.l) / (x1 - x0), (a.b - a.t) / (y1 - y0));
  V.plan = { s, ox: (a.l + a.r) / 2 - s * (x0 + x1) / 2, oy: (a.t + a.b) / 2 + s * (y0 + y1) / 2 };
}
const cam = () => { const a = S.cam.az * Math.PI / 180, e = S.cam.el * Math.PI / 180; return { ca: Math.cos(a), sa: Math.sin(a), se: Math.sin(e), ce: Math.cos(e) }; };
const proj = (p, z, c, v) => { const x = p[0] * c.ca - p[1] * c.sa, y = p[0] * c.sa + p[1] * c.ca; return [v.ox + v.s * x, v.oy - v.s * (y * c.se + z * c.ce)]; };
function bounds3(d) { const c = cam(), v = { s: 1, ox: 0, oy: 0 }, q = []; for (const p of d.plot || [[0, 0], [24, 30]]) q.push(proj(p, 0, c, v)); for (const i of d.items) for (const p of outline(i)) q.push(proj(p, 0, c, v), proj(p, Math.max(height(i), envelope(d) && vis("envelope") ? 15 : 0), c, v)); const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; }
function fit3() {
  const r = regions().d3; if (!r) { V.d3 = null; return; }
  const [x0, x1, y0, y1] = bounds3(doc()), a = safe(r, S.view === "3d"), s = Math.min((a.r - a.l) / (x1 - x0), (a.b - a.t) / (y1 - y0)) * 0.92;
  V.d3 = { s, ox: (a.l + a.r) / 2 - s * (x0 + x1) / 2, oy: (a.t + a.b) / 2 - s * (y0 + y1) / 2 };
}
const fit = () => { fitPlan(); fit3(); };

const meter = document.createElement("canvas").getContext("2d");
const textW = (t, px) => { meter.font = `500 ${px}px "Archivo Variable"`; return meter.measureText(t).width * 0.84; };

function planSvg(w, h) {
  const d = doc(), v = V.plan, P = ([x, y]) => [v.ox + x * v.s, v.oy - y * v.s], o = [], labels = [], taken = [], F = figures(d), env = envelope(d);
  const px = { small: 11, normal: 12, large: 14 }[S.annSize], dim = S.preview != null;
  const box = (x, y, t, size = px, lines = 1) => { const tw = Math.max(...[].concat(t).map((q) => textW(q, size))) / 2 + 2; return [x - tw, y - size, x + tw, y + 3 + (lines - 1) * (size + 2)]; };
  const free = (b) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  const put = (x, y, lines, size = px, must) => { lines = [].concat(lines); const b = box(x, y, lines, size, lines.length); if (!must && !free(b)) return false; taken.push(b); labels.push(...lines.map((t, i) => `<text class="halo" x="${x.toFixed(1)}" y="${(y + i * (size + 2)).toFixed(1)}" text-anchor="middle" style="font-size:${size}px">${esc(t)}</text>`)); return true; };
  o.push(`<defs><pattern id="hz" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="var(--draw-hatch)" stroke-width="1"/></pattern><pattern id="wet" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 2.5H5" stroke="var(--draw-hatch)" stroke-width="1"/></pattern></defs>`);
  // the road at the front, 12 m wide in the sample
  if (vis("map") && d.plot && d.edges[0]?.road) { const a = P([0, 0]), wR = d.edges[0].road, b = P([0, -wR]); const k = P([0, -wR / 2]);
    o.push(`<g><rect x="-10" y="${a[1]}" width="${w + 20}" height="${Math.max(0, b[1] - a[1])}" fill="var(--sheet)"/><path d="M-10 ${b[1]}H${w + 10}" stroke="var(--draw-thin)"/><path d="M-10 ${k[1]}H${w + 10}" stroke="var(--draw-thin)" stroke-dasharray="18 8"/></g>`); }
  if (!d.plot) { const st = 28; o.push(`<defs><pattern id="gr" width="${st}" height="${st}" patternUnits="userSpaceOnUse"><path d="M0 .5H${st}M.5 0V${st}" stroke="var(--draw-hatch)" fill="none"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#gr)"/>`); }
  if (d.plot && vis("plot")) {
    const pp = d.plot.map(P);
    o.push(`<polygon points="${pts(pp)}" fill="var(--draw-ground)"/>`);
    if (env && vis("envelope")) { o.push(`<path fill="url(#hz)" fill-rule="evenodd" d="M${pts(pp).replace(/ /g, "L")}Z M${pts(env.map(P)).replace(/ /g, "L")}Z"/><polygon points="${pts(env.map(P))}" fill="none" stroke="var(--ink)" stroke-width="1.25" stroke-dasharray="14 4 2 4"/>`); }
    o.push(`<polygon points="${pts(pp)}" fill="none" stroke="var(--draw-line)" stroke-width="2"/>`);
  } else if (env && vis("envelope")) o.push(`<polygon points="${pts(env.map(P))}" fill="none" stroke="var(--ink)" stroke-width="1.25" stroke-dasharray="14 4 2 4"/>`);
  const items = d.items.map((i) => ({ i, a: footprint(i) })).sort((a, b) => b.a - a.a).map((x) => x.i), topLevel = +(S.level.match(/\d/) || [0])[0];
  o.push(`<g${dim ? ' opacity=".28"' : ""}>`);
  for (const i of items) {
    if (!vis(i.sketch ? (i.kind === "poly" ? "shapes" : "sketches") : "elements")) continue;
    const q = outline(i).map(P), on = S.sel === i.id, above = !i.sketch && topLevel >= i.floors, badEl = F.broken.some((b) => b.el === i.id);
    o.push(`<g role="button" tabindex="0" data-item="${i.id}" aria-label="${esc(i.name)}, ${fmt(footprint(i), "A")}" aria-pressed="${on}"${S.sel === i.id ? "" : ""}><polygon class="hit" points="${pts(q)}" fill="${i.sketch ? "var(--draw-ground)" : "var(--draw-floor)"}" fill-opacity="${i.sketch ? 0.6 : 1}" stroke="${on ? "var(--ink)" : badEl ? "var(--broken)" : i.sketch ? "var(--draw-thin)" : "var(--draw-line)"}" stroke-width="${i.sketch ? 1.25 : 3}" ${i.sketch || above ? 'stroke-dasharray="6 4"' : ""}/></g>`);
  }
  if (vis("rooms")) for (const r of d.rooms.filter((r) => r.level === S.level && vis("elements"))) {
    const q = r.o.map(P), on = S.sel === r.id || S.rowRoom === r.id;
    o.push(`<g role="button" tabindex="0" data-item="${r.id}" aria-label="${esc(r.name)}, ${fmt(shoe(r.o), "A")}" aria-pressed="${on}"><polygon class="hit" points="${pts(q)}" fill="${on ? "var(--ink-wash)" : "var(--draw-floor)"}" stroke="var(--draw-line)" stroke-width="1.25"/>${WET.test(r.type) && !on ? `<polygon points="${pts(q)}" fill="url(#wet)" pointer-events="none"/>` : ""}</g>`);
  }
  if (vis("elements") && vis("rooms")) for (const i of items.filter((i) => !i.sketch && d.rooms.some((r) => r.el === i.id && r.level === S.level))) o.push(`<polygon points="${pts(outline(i).map(P))}" fill="none" stroke="${F.broken.some((b) => b.el === i.id) ? "var(--broken)" : "var(--draw-line)"}" stroke-width="3" pointer-events="none"/>`);
  o.push("</g>");
  const g = d.grid && d.items.find((i) => i.id === d.grid.el);
  if (g && vis("grid") && !dim) {
    const a = (g.rot || 0) * Math.PI / 180, W = g.w, H = g.d, loc = (x, y) => { x -= W / 2; y -= H / 2; const q = P([g.x + x * Math.cos(a) - y * Math.sin(a), g.y + x * Math.sin(a) + y * Math.cos(a)]); return q; };
    const line = (n, A, B, handle) => { const dx = A[0] - B[0], dy = A[1] - B[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L], c = [A[0] + u[0] * 18, A[1] + u[1] * 18]; taken.push([c[0] - 10, c[1] - 10, c[0] + 10, c[1] + 10]);
      const own = S.tool === "grid" || S.sel === g.id; // bubbles become handles when the grid is in hand
      o.push(`<path d="M${c[0] - u[0] * 9} ${c[1] - u[1] * 9}L${B[0]} ${B[1]}" stroke="var(--draw-thin)" stroke-dasharray="10 3 2 3" pointer-events="none"/><g ${own ? `data-bub="${handle}"${ft("S39")} style="cursor:move" role="button" tabindex="0" aria-label="Grid line ${n}: arrow keys move it"` : 'pointer-events="none"'}><circle class="hit" cx="${c[0]}" cy="${c[1]}" r="9" fill="var(--plate)" stroke="${own ? "var(--ink)" : "var(--draw-thin)"}"/><text x="${c[0]}" y="${c[1] + 4}" text-anchor="middle" style="${own ? "fill:var(--ink)" : "fill:var(--text-2)"}">${n}</text></g>`); };
    let x = 0; [0, ...d.grid.across].forEach((b, i) => { x += b; line(String(i + 1), loc(x, 0), loc(x, H), "x" + i); });
    let y = 0; [0, ...d.grid.along].forEach((b, i) => { y += b; line("ABCDEFGHIJKL"[i], loc(0, y), loc(W, y), "y" + i); });
  }
  // an option shown before it is kept
  if (dim) for (const q of optionShapes(S.preview)) o.push(`<polygon points="${pts(q.map(P))}" fill="var(--ink-wash)" fill-opacity=".75" stroke="var(--ink)" stroke-width="2.5"/>`);
  // the names, only when asked for
  if (S.ann && !dim) {
    const U = (s) => s.toUpperCase(), A = S.annOn; S.skipped = 0;
    for (const i of items) { if (!vis(i.sketch ? "sketches" : "elements")) continue; const q = outline(i).map(P), b = Math.max(...q.map((p) => p[1])), x = (Math.min(...q.map((p) => p[0])) + Math.max(...q.map((p) => p[0]))) / 2, l = [A.names && U(i.name), A.areas && U(fmt(footprint(i), "A")), A.heights && !i.sketch && "H " + U(fmt(height(i), "L"))].filter(Boolean).join("  "); if (!l) continue;
      const off = g && g.id === i.id && vis("grid") ? px + 30 : px + 4; if (!put(x, b + off, l) && !put(x, b + px + 4, U(i.name)) && !put(x, Math.min(...q.map((p) => p[1])) - 6, l)) S.skipped++; }
    if (vis("rooms")) for (const r of d.rooms.filter((r) => r.level === S.level)) {
      const q = r.o.map(P), x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0])), y0 = Math.min(...q.map((p) => p[1])), y1 = Math.max(...q.map((p) => p[1])), lines = [], fitW = x1 - x0 - 8, cap = U(r.name); let done = false;
      if (A.names) for (const word of cap.split(" ")) { const last = lines[lines.length - 1]; if (last && textW(last + " " + word, px) < fitW) lines[lines.length - 1] = last + " " + word; else lines.push(word); }
      if (A.areas) lines.push(U(fmt(shoe(r.o), "A")));
      for (const size of [px, 11]) for (const cut of [lines, lines.slice(0, A.areas ? -1 : undefined)]) if (!done && cut.length && cut.every((t) => textW(t, size) <= fitW) && cut.length * (size + 2) <= y1 - y0 - 6) { put((x0 + x1) / 2, y1 - 6 - (cut.length - 1) * (size + 2), cut, size, true); done = true; }
      if (!done && lines.length) S.skipped++;
    }
    if (d.plot) { const p = d.plot, c = mid(p), low = Math.max(...p.map((q) => P(q)[1])), cx = P([c[0], 0])[0];
      if (A.sides) p.forEach((a, i) => { const b = p[(i + 1) % p.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], q = P(m), t = U(fmt(L, "L")), e = Math.abs(n[0]) * (textW(t, px) / 2 + 8) + Math.abs(n[1]) * 12; if (!put(q[0] + n[0] * e, q[1] - n[1] * e + 4, t)) S.skipped++; });
      if (A.setbacks && env) { const s = D.rules.setbacks_by_edge_m; [[c[0], s[0] / 2, s[0]], [19.4, 7, s[1]], [9, 26.2, s[3]], [0.75, 16.5, s[4]]].forEach(([x, y, n]) => { const q = P([x, y]); if (!put(q[0], q[1] + 4, U(fmt(n, "L")), 11)) S.skipped++; }); }
      const under = [[A.plot && "PLOT " + U(fmt(F.plot, "A")), A.envelope && env && "INSIDE SETBACKS " + U(fmt(D.rules.envelope_area_m2, "A"))].filter(Boolean).join("   "), A.ratios ? `FAR ${F.far.toFixed(2)}   COVERAGE ${F.cov.toFixed(2)}` : ""].filter(Boolean);
      if (under.length && !put(cx, low + 34, under)) S.skipped++;
    }
  } else if (S.hover && !dim) { const i = find(S.hover); if (i) { const q = outline(i).map(P); put((Math.min(...q.map((p) => p[0])) + Math.max(...q.map((p) => p[0]))) / 2, Math.max(...q.map((p) => p[1])) + (i.o ? -6 : 13), i.name.toUpperCase(), 12, true); } }
  // which edge faces the road: asked only while Site is out
  if (S.panel === "site" && d.plot) d.plot.forEach((a, i) => { const b = d.plot[(i + 1) % d.plot.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], q = P([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), x = q[0] + n[0] * 0, y = q[1], fr = d.edges[i]?.role === "front"; o.push(`<g role="button" tabindex="0"${at("front", i)}${ft("S40")} aria-label="Edge ${i + 1}, ${d.edges[i]?.role || "no role"}: make it the front"><rect class="hit" x="${x - 12}" y="${y - 12}" width="24" height="24" fill="${fr ? "var(--ink)" : "var(--frame)"}" stroke="var(--ink)" stroke-width="1.5"/><text x="${x}" y="${y + 4}" text-anchor="middle" style="font-weight:600;font-size:12px;fill:${fr ? "var(--on-ink)" : "var(--ink)"}">${i + 1}</text></g>`); });
  // what is chosen: handles
  const s = S.sel && !dim && d.items.find((i) => i.id === S.sel);
  if (s && !S.past) { const q = outline(s).map(P); o.push(`<polygon points="${pts(q)}" fill="none" stroke="var(--ink)" stroke-width="2.5" pointer-events="none"/>`);
    const hd = (k, p, name) => o.push(`<g data-h="${k}" role="button" tabindex="0" aria-label="${name}" style="cursor:${k === "rot" ? "grab" : "move"}"><rect x="${p[0] - 12}" y="${p[1] - 12}" width="24" height="24" fill="transparent"/>${k === "rot" ? `<circle class="hit" cx="${p[0]}" cy="${p[1]}" r="6" fill="var(--plate)" stroke="var(--ink)" stroke-width="2"/>` : `<rect class="hit" x="${p[0] - 4.5}" y="${p[1] - 4.5}" width="9" height="9" fill="var(--plate)" stroke="var(--ink)" stroke-width="2"/>`}</g>`);
    if (s.kind === "box") { const m = (a, b) => [(q[a][0] + q[b][0]) / 2, (q[a][1] + q[b][1]) / 2], t = m(2, 3), c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], L = Math.hypot(t[0] - c[0], t[1] - c[1]), r = [t[0] + (t[0] - c[0]) / L * 26, t[1] + (t[1] - c[1]) / L * 26];
      o.push(`<path d="M${t}L${r}" stroke="var(--ink)" pointer-events="none"/>`); hd("s", m(0, 1), "South side: arrow keys stretch it"); hd("e", m(1, 2), "East side: arrow keys stretch it"); hd("n", t, "North side: arrow keys stretch it"); hd("w", m(3, 0), "West side: arrow keys stretch it"); hd("rot", r, "Round handle: arrow keys turn it by 15 degrees"); }
    if (s.kind === "poly") q.forEach((p, i) => hd("c" + i, p, `Corner ${i + 1}: arrow keys move it`)); }
  if (S.draft.length) { const q = S.draft.map(P), c = S.ptr ? [...q, P(S.ptr)] : q, rect = S.tool === "room" && S.opt.room.how === "rect" && S.ptr;
    if (rect) { const [a, b] = [S.draft[0], S.ptr]; o.push(`<polygon points="${pts([a, [b[0], a[1]], b, [a[0], b[1]]].map(P))}" fill="var(--ink-wash)" fill-opacity=".7" stroke="var(--ink)" stroke-width="2"/>`); } else o.push(`<polyline points="${pts(c)}" fill="none" stroke="var(--ink)" stroke-width="2"/>`);
    q.forEach((p) => o.push(`<rect x="${p[0] - 4}" y="${p[1] - 4}" width="8" height="8" fill="var(--ink)"/>`));
    if (S.tool === "measure" && c.length > 1) { const a = S.draft[0], b = S.draft[1] || S.ptr; put((c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2 - 8, fmt(Math.hypot(a[0] - b[0], a[1] - b[1]), "L").toUpperCase(), 13, true); } }
  if (S.ghost) { const q = P(S.ghost), gw = S.opt.box.w * v.s, gd = S.opt.box.d * v.s; o.push(S.tool === "box" ? `<rect x="${q[0] - gw / 2}" y="${q[1] - gd / 2}" width="${gw}" height="${gd}" fill="var(--ink-wash)" fill-opacity=".6" stroke="var(--ink)" stroke-width="2" pointer-events="none"/>` : `<circle cx="${q[0]}" cy="${q[1]}" r="${Math.sqrt(S.opt.bubble.a / Math.PI) * v.s}" fill="var(--ink-wash)" fill-opacity=".6" stroke="var(--ink)" stroke-width="2" pointer-events="none"/>`); }
  if (d.pin && vis("map") && S.panel === "site") { const q = P([0, 0]); o.push(`<path d="M${q[0]} ${q[1]}l-7 -13a8 8 0 1 1 14 0z" fill="var(--ink)" pointer-events="none"/>`); }
  return `<svg class="view" data-view="plan" role="application" tabindex="0" aria-label="Plan of ${S.level}. Arrow keys pan, plus and minus zoom."${ft("S24 S31 S32 S33")} width="${w}" height="${h}" style="left:0;width:${w}px">${o.join("")}${labels.length ? `<g pointer-events="none">${labels.join("")}</g>` : ""}</svg>`;
}

/** Prisms, far to near, three tones and no shadow. */
function solid(d, v, c, live = true) {
  const o = [], shade = S.style === "shaded" || !live, away = [c.sa, c.ca], env = envelope(d), list = [];
  if (d.plot) o.push(`<polygon points="${pts(d.plot.map((p) => proj(p, 0, c, v)))}" fill="${shade ? "var(--draw-ground)" : "none"}" stroke="var(--draw-line)" stroke-width="${live ? 2 : 1}"/>`);
  if (env && live && vis("envelope")) o.push(`<polygon points="${pts(env.map((p) => proj(p, 0, c, v)))}" fill="none" stroke="var(--ink)" stroke-dasharray="14 4 2 4"/>`);
  for (const i of d.items) { if (live && !vis(i.sketch ? "sketches" : "elements")) continue; if (i.sketch) { if (live) o.push(`<polygon data-item="${i.id}" points="${pts(outline(i).map((p) => proj(p, 0, c, v)))}" fill="none" stroke="${S.sel === i.id ? "var(--ink)" : "var(--draw-thin)"}" stroke-width="1.25" stroke-dasharray="6 4"/>`); continue; }
    const h = height(i), cut = live && env && h > 15; list.push({ i, z0: 0, z1: cut ? 15 : h }); if (cut) list.push({ i, z0: 15, z1: h, bad: true }); }
  list.sort((a, b) => { const p = mid(outline(a.i)), q = mid(outline(b.i)); return (q[0] * away[0] + q[1] * away[1]) - (p[0] * away[0] + p[1] * away[1]) || a.z0 - b.z0; });
  for (const { i, z0, z1, bad } of list) {
    let p = outline(i); if (p.reduce((a, q, k) => { const n = p[(k + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0) < 0) p = [...p].reverse();
    const on = live && S.sel === i.id, st = bad ? "var(--broken)" : on ? "var(--ink)" : "var(--draw-line)", sw = live ? (on ? 2 : 1.25) : 0.9; o.push(live ? `<g data-item="${i.id}" role="button" tabindex="0" aria-label="${esc(i.name)}, ${fmt(height(i), "L")} high" class="hit">` : "<g>");
    p.forEach((a, k) => { const b = p[(k + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; if (shade && n[0] * away[0] + n[1] * away[1] >= -1e-6) return;
      const f = bad ? "var(--broken-wash)" : n[0] * 0.5 - n[1] * 0.2 > 0.15 ? "var(--solid-b)" : "var(--solid-a)"; o.push(`<polygon points="${pts([proj(a, z0, c, v), proj(b, z0, c, v), proj(b, z1, c, v), proj(a, z1, c, v)])}" fill="${shade ? f : "none"}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"/>`);
      if (shade || true) for (let z = i.fh; z < z1 - 0.01; z += i.fh) if (z > z0) { const q = [proj(a, z, c, v), proj(b, z, c, v)]; o.push(`<path d="M${q[0]}L${q[1]}" stroke="${st}" stroke-width="${sw * 0.6}"/>`); } });
    const cap = c.se >= 0 ? z1 : z0; o.push(`<polygon points="${pts(p.map((q) => proj(q, cap, c, v)))}" fill="${shade ? (bad ? "var(--broken-wash)" : on ? "var(--ink-wash)" : "var(--solid-top)") : "none"}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"/></g>`);
  }
  if (env && live && vis("envelope")) { o.push(`<g pointer-events="none" stroke="var(--ink)" fill="none" stroke-dasharray="14 4 2 4"><polygon points="${pts(env.map((p) => proj(p, 15, c, v)))}"/>${env.map((p) => `<path d="M${proj(p, 0, c, v)}L${proj(p, 15, c, v)}"/>`).join("")}</g>`); const q = env.map((p) => proj(p, 15, c, v)).sort((a, b) => b[0] - a[0])[0]; if (S.ann) o.push(`<text class="halo" x="${q[0] + 6}" y="${q[1] + 4}">15.00 M ALLOWED</text>`.replace("15.00 M", fmt(15, "L").toUpperCase())); }
  if (S.ann && live) for (const i of d.items.filter((i) => !i.sketch)) { const q = outline(i).map((p) => proj(p, 0, c, v)), b = Math.max(...q.map((p) => p[1])), x = q.find((p) => p[1] === b)[0]; o.push(`<text class="halo" x="${x}" y="${b + 15}" text-anchor="middle" style="font-size:12px">${esc(i.name.toUpperCase())}</text>`); }
  return o.join("");
}
/** The two options of the sample. It holds their figures, not their corners: these outlines have the right area and stand inside the setbacks. */
function optionItems(n) {
  const m = D.massing[n]; if (!m) return null; const mk = (id, name, x, y, w, d) => ({ id, name, sketch: false, kind: "box", x, y, w, d, rot: 0, floors: 4, fh: 3 });
  return n === 0 ? [mk("o1", "Element 1", 9.7, 13.1, 16, 256.035 / 16)] : [mk("o1", "Element 1", 9.2, 8.9, 13.4, 7.5), mk("o2", "Element 2", 9.2, 18.2, 13.4, 7.5)];
}
const optionShapes = (n) => (optionItems(n) || doc().items.filter((i) => !i.sketch)).map(outline);
function optionPic(n) { const d = { plot: D.plot.outline_m, edges: [], items: optionItems(n) || S.doc.items }, c = { ca: Math.SQRT1_2, sa: -Math.SQRT1_2, se: 0.577, ce: 0.816 }, v = { s: 1.75, ox: 12, oy: 47 }; return `<svg class="pic" viewBox="0 0 86 62" role="img" aria-label="Outline of this option">${solid(d, v, c, false)}</svg>`; }

function draw() {
  const r = regions(); if ((r.plan && !V.plan) || (r.d3 && !V.d3) || S.refit) { S.refit = false; fit(); }
  let h = ""; if (r.plan) h += planSvg(r.plan.w, r.H);
  if (r.d3) h += `<svg class="view" data-view="d3" role="application" tabindex="0" aria-label="3D view from ${S.cam.name}. Arrow keys turn it, Shift with arrows pans." width="${r.d3.w}" height="${r.H}" style="left:${r.d3.x}px;width:${r.d3.w}px">${solid(doc(), V.d3, cam())}</svg>`;
  if (r.plan && r.d3) h += `<div class="divide" style="left:${r.d3.x}px"></div>`;
  if (S.block && S.shown === "open") h += `<p class="credits"${ft("S30")}>OpenFreeMap © OpenMapTiles, data from OpenStreetMap</p>`;
  const c = $("#canvas"), had = c.contains(document.activeElement) && document.activeElement; mount(c, h);
  if (had && !c.contains(document.activeElement)) ($(had.dataset.h ? `[data-h="${had.dataset.h}"]` : had.dataset.bub ? `[data-bub="${had.dataset.bub}"]` : had.dataset.view ? `[data-view="${had.dataset.view}"]` : "x", c) || c.firstElementChild)?.focus({ preventScroll: true });
}
