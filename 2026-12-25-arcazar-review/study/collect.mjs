// Study only: the sample project's figures, as the core and the server answer them, into sample-project.json.
import { writeFileSync } from "node:fs";
import { chromium, person, project, site, open, ask, PLOT } from "./seed.mjs";
import { villa } from "./sample.mjs";
const b = await chromium.launch(); const t = Date.now() % 1e6;
const w = await person("collect " + t), w2 = await person("collect b " + t), w3 = await person("collect c " + t);
const main = await villa(b, w, "Villa at Gomti Nagar"), tall = await villa(b, w2, "Villa at Gomti Nagar", { floors: 5 });
const bare = await project(w3, "Villa at Gomti Nagar"); await site(w3, bare);
const r2 = (v) => (typeof v === "number" ? Math.round(v * 1e4) / 1e4 : Array.isArray(v) ? v.map(r2) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r2(x)])) : v);
const rules = async (page) => { const r = await ask(page, "rules.results", {}); const cl = (t) => [...new Set(t.used.map((u) => u.clause))].join(", ");
  const l = (label, x, limit) => ({ label, used: x.used, limit, outcome: x.outcome, clause: cl(x.trace), reason: x.reason?.message ?? null, unverified: x.trace.unverified });
  return { authority: r.authority, permission_words: r.permission, permission: r.check.permission.outcome, permission_clause: cl(r.check.permission.trace), limits: [l("Ground coverage, m2", r.check.coverage, r.check.coverage.limit), l("Built-up area, m2 (base)", r.check.far, r.check.far.base), l("Height, m", r.check.height, r.check.height.limit)],
    built_up_area_maximum_m2: r.check.far.max, purchasable_m2: r.check.far.purchasable, charge_rupees: r.check.far.charge, obligations: r.check.far.obligations, setbacks_by_edge_m: r.envelope?.setbacks, envelope_area_m2: r.envelope?.area, envelope_outline_m: r.envelope?.outlines[0].map(([x, y]) => [x, y]), blocks: r.blocks, not_checked: r.not_checked }; };
const page = await open(b, w, main.id), page2 = await open(b, w2, tall.id);
const levels = [], rooms = [], findings = [], scores = {}, conflicts = [], elements = [], drawn = new Set(); let grid;
const kids = (id) => ask(page, "children", { id });
for (const c of await kids("site")) { const o = await ask(page, "object", { id: c.id }); elements.push({ kind: c.kind, name: o.parameters.name ?? o.parameters.label ?? null, parameters: o.parameters, values: o.values });
  if (c.kind !== "block") continue;
  for (const l of await kids(c.id)) { if (l.kind === "grid") { grid = await ask(page, "grid", { id: l.id }); continue; } if (l.kind !== "level") continue; const o2 = await ask(page, "object", { id: l.id });
    levels.push({ element: o.parameters.name, name: o2.parameters.name, elevation_m: o2.parameters.elevation });
    const walk = async (pid) => { for (const s of await kids(pid)) { if (s.kind === "space") { const i = await ask(page, "space", { id: s.id }); rooms.push({ level: o2.parameters.name, name: i.name, type: i.space_type, area_m2: i.area, outline_m: (i.outline ?? []).map(([x, y]) => [x, y]) }); } else await walk(s.id); } };
    const before = rooms.length; await walk(l.id); if (rooms.length > before) { const n = o2.parameters.name; findings.push(...(await ask(page, "layout.check", { layout: l.id })).map((f) => ({ level: n, ...f }))); scores[n] = await ask(page, "adjacency.score", { layout: l.id }); } } }
levels.sort((a, b) => a.element.localeCompare(b.element) || a.elevation_m - b.elevation_m); rooms.sort((a, b) => a.level.localeCompare(b.level));
const safe = async (f) => { try { return await f(); } catch (e) { return { error: String(e).slice(0, 200) }; } };
const run = async (who, p, request, tasks) => { let r = (await who.call("POST", `/projects/${p}/agent-runs`, { request, tasks })).run; while (["running", "stopping"].includes(r.state)) { await new Promise((z) => setTimeout(z, 1000)); r = (await who.call("GET", `/projects/${p}/agent-runs/${r.id}`)).run; } return r; };
const team = await w.call("GET", `/projects/${main.id}/agents`);
const massing = await safe(() => run(w3, bare.id, "Two massings for the villa, side by side", []));
const adviser = await safe(() => run(w2, tall.id, "Explain the rules this option breaks, and try one fix", [{ agent: "rule-adviser", title: "Broken rules explained", text: "Explain each broken rule and try one correction." }]));
const brief = await safe(() => run(w3, bare.id, "We want three bedrooms, about 150 sq ft each, a kitchen and two home theatres. 20% circulation.", [{ agent: "brief-reader", title: "Programme from the brief", text: "Turn the brief into rows of the programme." }]));
const logs = await safe(() => w3.call("GET", `/projects/${bare.id}/agents/massing-designer/log`));
const out = r2({
  note: "SAMPLE DATA, not a real client or a real empty plot. The plot, rooms and brief were made up for the study. Every figure was computed by Arcazar's own core on 2026-12-25 and copied from its answers. All lengths are metres and areas square metres; the origin is the plot's south-west corner, x east, y north.",
  project: { name: "Villa at Gomti Nagar", authority: "Lucknow Development Authority", use: "Residential, plotted, single unit", pin: { latitude: 26.8508, longitude: 80.9993 }, north_angle_deg: 0, units: "Metres, square metres" },
  plot: { outline_m: PLOT, edges: [["front", 12], ["side", null], ["side", null], ["rear", null], ["side", null]].map(([role, road], i) => ({ edge: i + 1, role, road_width_m: road })) },
  figures: await ask(page, "site_totals"), rules: await rules(page), elements, levels, grid, rooms,
  planning_checks: findings, programme_comparison: await safe(() => ask(page, "programme.comparison", {})), programme_totals: await safe(() => ask(page, "programme.totals", {})), adjacency_by_level: scores,
  ready_to_submit: await safe(() => w.call("GET", `/projects/${main.id}/ready`)),
  history_last: (await ask(page, "history", { from: 1, limit: 100 })).slice(-6).map((e) => ({ kind: e.kind, words: e.words ?? e.command?.name })),
  state_with_a_broken_rule: { about: "The same villa with five floors in the main house in place of three.", figures: await ask(page2, "site_totals"), rules: await rules(page2) },
  agents: team.agents.map((a) => ({ id: a.id, name: a.name, purpose: a.purpose, tools: a.tools })), agent_runs: { about: "The answers come from the application's scripted test model; the figures and the rule checks are real.", massing, adviser, brief, massing_designer_log: logs },
});
writeFileSync("sample-project.json", JSON.stringify(out, null, 1)); console.log("ok", rooms.length, findings.length, JSON.stringify(out.figures)); await b.close();
