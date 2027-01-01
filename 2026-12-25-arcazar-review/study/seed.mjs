// Study only: builds a sample project on the THROWAWAY test server (harness, port 4391).
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
const require = createRequire("C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/apps/web/package.json");
export const { chromium, request } = require("@playwright/test");
export const BASE = "http://localhost:4391";
export const id = () => randomBytes(16).toString("hex").replace(/^(.{12})./, "$17").replace(/^(.{16})./, "$18");
export const PLOT = [[0,0],[20,0],[21.5,14],[18.5,29],[0,27]];
export async function person(name) {
  const ctx = await request.newContext({ baseURL: BASE });
  const { token } = await (await ctx.post("/dev/sign-in", { data: { person: name } })).json();
  const headers = { Authorization: `Bearer ${token}` };
  const call = async (m, p, data) => {
    const r = await ctx.fetch("/api/v1" + p, { method: m, headers, ...(data ? { data } : {}) });
    const t = await r.text();
    if (!r.ok()) throw new Error(`${m} ${p} ${data?.command?.name ?? ""}: ${r.status()} ${t}`);
    return t ? JSON.parse(t) : null;
  };
  return { name, token, headers, call };
}
export async function project(who, name) {
  const p = (await who.call("POST", "/projects", { name })).project.id;
  const cmd = (name, args, version = 1) => who.call("POST", `/projects/${p}/commands`, { command: { name, version, args } });
  return { id: p, cmd };
}
export async function site(who, p, { rules = true } = {}) {
  await p.cmd("site.set_location", { latitude: 26.8508, longitude: 80.9993, north_angle: 0 });
  await p.cmd("site.set_plot", { outline: PLOT.map(([x, y]) => [x, y, 0]), edges: PLOT.map(() => ({ role: "side" })), entry: { method: "sides_angles", closing: "none", misclosure: 0 } });
  if (!rules) return;
  const g = await who.call("GET", `/projects/${p.id}/governing`);
  const st = g.states[0];
  const auth = st.authorities.find((a) => /Lucknow/.test(a.name));
  await who.call("POST", `/projects/${p.id}/governing`, { authority: auth.name, state: st.name, use: "residential-plotted-single-unit", unlisted: false, sequence: g.sequence, drop_confirmed: false, replace_own: false });
  await p.cmd("rules.set_facts", { facts: { area_class: "built_up", circle_rate: 42000 } });
  await p.cmd("site.set_edge", { index: 0, role: "front", road_width: 12 });
  await p.cmd("site.set_edge", { index: 1, role: "side" });
  await p.cmd("site.set_edge", { index: 2, role: "side" });
  await p.cmd("site.set_edge", { index: 3, role: "rear" });
  await p.cmd("site.set_edge", { index: 4, role: "side" });
}
export async function open(browser, who, pid, size = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport: size, baseURL: BASE });
  const page = await ctx.newPage();
  await page.addInitScript(([person, token]) => sessionStorage.setItem("arcazar.session", JSON.stringify({ person, token, provider: "development" })), [who.name, who.token]);
  await page.goto(pid ? `/projects/${pid}` : "/");
  if (pid) { await page.locator("[data-shell-ready]").waitFor(); await page.waitForFunction(() => window.arcazar !== undefined); await page.waitForTimeout(2500); }
  return page;
}
export const ask = (page, n, a) => page.evaluate(([n, a]) => window.arcazar.query(n, a), [n, a]);
