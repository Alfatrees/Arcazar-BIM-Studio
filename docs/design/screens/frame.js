/*
 * The shared frame of the drawings: bars, plan and columns. A page fills it with
 * <template data-slot="left|right|over|page">. The figures are samples: the test plot F2, 30 by
 * 40 m, under the test sheet TEST-A, worked by hand (B0.6 specification 8.4).
 */
const icon = (name, size = "md") =>
  `<svg class="icon icon-${size}" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
const params = new URLSearchParams(location.search);
document.documentElement.dataset.theme = params.get("theme") === "light" ? "light" : "dark";

const TOOLS = {
  Home: [["select", "Select"], ["move", "Move"], ["rotate", "Rotate"], ["measure", "Measure"]],
  Site: [["search", "Search"], ["coordinates", "Coordinates"], ["north", "North"], null, ["trace", "Trace"], ["sides", "Sides and angles"], ["bearings", "Bearings"], ["dxf", "DXF"], null, ["edges", "Edges"], ["ruleSheet", "Rules"]],
  Concept: [["box", "Box"], ["free", "Free shape"], ["circle", "Circle"], null, ["level", "Levels"], ["areas", "Rooms"]],
};

/** Metres of the plot to the plan's own drawing units. */
const X = (x) => 480 + x * 14;
const Y = (y) => 640 - y * 14;
const rect = (cls, x, y, w, h) =>
  `<rect class="${cls}" x="${X(x)}" y="${Y(y + h)}" width="${w * 14}" height="${h * 14}"/>`;

function plan(kind) {
  const lines = [];
  for (let i = 0; i <= 1440; i += 28) lines.push(`<path class="p-grid" d="M${i} 0V900M0 ${i}H1440"/>`);
  const elements = kind === "empty" || kind === "edges" ? "" :
    `${rect("p-element", 5, 11, 20, 20)}<text class="p-text" x="${X(15)}" y="${Y(21)}">BUILDING A</text>
     <text class="p-quiet" x="${X(15)}" y="${Y(21) + 16}">400.00 m²</text>`;
  const marks = [["1", 15, 0], ["2", 30, 20], ["3", 15, 40], ["4", 0, 20]]
    .map(([n, x, y]) => `<circle class="p-dot" cx="${X(x)}" cy="${Y(y)}" r="10"/><text class="p-text" x="${X(x)}" y="${Y(y) + 4}">${n}</text>`).join("");
  return `<svg viewBox="0 0 1440 736" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Plan of the plot">
    ${lines.join("")}
    <rect class="p-road" x="${X(-8)}" y="${Y(-1)}" width="${46 * 14}" height="40"/>
    <text class="p-quiet" x="${X(15)}" y="${Y(-1) + 24}">ROAD, 12.00 m</text>
    ${rect("p-plot", 0, 0, 30, 40)}
    ${kind === "empty" ? "" : rect("p-area", 3, 6, 24, 31)}
    ${elements}
    <path class="p-front" d="M${X(0)} ${Y(0)}H${X(30)}"/>${marks}</svg>`;
}

const slot = (name) => document.querySelector(`template[data-slot="${name}"]`)?.innerHTML ?? "";

function topBar(project) {
  return `<header class="frame-top"><span class="brand">${icon("brand", "brand")}Arcazar</span>
    ${project ? `<button type="button" class="button tone-quiet">Plot F2 ${icon("chevronDown", "sm")}</button><span class="quiet small">Saved</span>` : ""}
    <span class="grow"></span>
    ${project ? ["undo", "redo", "theme", "help"].map((i) => `<button type="button" class="icon-button kind-bar" aria-label="${i}">${icon(i)}</button>`).join("") : ""}
    <span class="badge">Sample figures</span></header>`;
}

function build() {
  const { tab = "Site", tool = "", drawn = "plan", frame = "workspace" } = document.body.dataset;
  const root = document.createElement("div");
  root.className = "frame";
  if (frame === "page") {
    root.innerHTML = `${topBar(false)}<main class="page">${slot("page")}</main>`;
  } else {
    const tabs = ["File", "Home", "Site", "Concept", "Architecture", "Analyze", "View", "Manage"];
    root.innerHTML = `${topBar(true)}
      <div class="frame-tabs tabs tabs-ribbon" role="tablist" aria-label="Tools">
        ${tabs.map((t) => `<button type="button" role="tab" class="tab" aria-selected="${t === tab}">${t}</button>`).join("")}</div>
      <div class="frame-tools">${(TOOLS[tab] ?? TOOLS.Site).reduce((sets, t) => (t === null ? sets.push([]) : sets.at(-1).push(t), sets), [[]])
        .map((set) => `<div class="tool-set">${set.map(([i, n]) => `<button type="button" class="icon-button kind-tool${n === tool ? " is-active" : ""}" aria-label="${n}" aria-pressed="${n === tool}">${icon(i)}</button>`).join("")}</div>`).join("")}</div>
      <main class="stage">${drawn === "none" ? "" : plan(drawn)}
        ${slot("left") && `<div class="column column-left">${slot("left")}</div>`}
        ${slot("over")}
        ${slot("right") && `<div class="column column-right">${slot("right")}</div>`}
        ${drawn === "none" ? "" : `<div class="foot-bar">${["1:252", "Ground", "Shaded", "Fit", "Snap on"].map((b) => `<button type="button" class="button tone-quiet">${b}</button>`).join("")}</div>
        <span class="credit">OpenFreeMap © OpenMapTiles, data from OpenStreetMap</span>`}
      </main>
      <footer class="frame-status"><span class="grow">${document.body.dataset.status ?? "Ready."}</span><span>Level: Ground</span><span>Metres, square metres</span></footer>`;
  }
  document.body.append(root);
  const dialog = slot("dialog");
  if (dialog) root.insertAdjacentHTML("beforeend", `<div class="veil">${dialog}</div>`);
  for (const e of document.querySelectorAll("[data-icon]")) e.outerHTML = icon(e.dataset.icon, e.dataset.size);
}
window.addEventListener("DOMContentLoaded", build);
