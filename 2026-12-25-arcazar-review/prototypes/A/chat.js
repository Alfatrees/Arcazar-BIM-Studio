// The chat: one slim bar at the bottom middle that grows into the conversation.
const C = { open: false, drawer: null, run: null, past: [], queue: [], chip: true, attach: [], form: { n: "1, 2", f: 4 }, log: null };
const STEP = { massing: [["Supervisor", "gives One element and Two elements to the Massing designer"], ["Massing designer", "reading what the bye-law allows"], ["Massing designer", "working out where elements can stand"], ["Massing designer", "putting the elements in its options"], ["Rule verifier", "reading the rule results"], ["Quality checker", "comparing the result with what was asked"]],
  rules: [["Rule adviser", "reading the rule results"], ["Rule verifier", "reading them once more"]], brief: [["Brief reader", "reading the brief"], ["Brief reader", "making rows of the programme"], ["Quality checker", "comparing the rows with the brief"]], report: [["Report maker", "checking the option"], ["Report maker", "making the report"]] };
const ASKS = { massing: () => `Massings for ${S.doc.name}: ${C.form.n} elements, ${C.form.f} floors`, rules: () => "Explain the rules this option breaks, and try one fix", brief: () => D.brief.request, report: () => "Make the feasibility report" };
const working = () => C.run && ["working", "stopping"].includes(C.run.state);
const LOGWORDS = { "rules.permissible": "Read what the bye-law allows", "massing.propose": "Worked out where elements can stand", "massing.apply": "Put the elements in its option", "option.check": "Checked the rules", "task.finish": "Handed its work back" };

function ask(kind, words) {
  words = words || ASKS[kind](); if (working()) { C.queue.push([kind, words]); C.open = true; return render(); }
  if (C.run) C.past.unshift(C.run); C.run = { kind, words, state: "working", at: 0, sel: C.chip && S.sel ? find(S.sel)?.name : null }; S.preview = null; C.drawer = null; C.open = true;
  if (!STEP[kind]) { C.run.state = "finished"; C.run.out = "other"; return render(); }
  if (kind === "massing" && !envelope()) { C.run.state = "failed"; C.run.out = "noplot"; return render(); }
  clearInterval(C.t); C.t = setInterval(step, window.FAST ? 60 : 950); render();
}
function step() {
  const r = C.run; if (r.state === "stopping") return end("stopped"); if (r.state !== "working") return; r.at++;
  if (r.at < STEP[r.kind].length) return render();
  if (r.kind === "report") { S.doc.reports.unshift(reportName()); S.log.unshift({ who: "Report maker", words: "Feasibility report made", code: "report.generate", ok: true }); }
  if (r.kind === "rules") { const F = figures(); r.found = F.broken.map((b) => b.text); r.open = ["none", "unknown"].includes(F.state) && F.words; }
  end(r.kind === "massing" || r.kind === "brief" ? "choose" : "finished");
}
function end(state) { clearInterval(C.t); C.run.state = state; if (state === "choose" && C.run.kind === "massing") S.preview = 0; render(); if (state !== "choose" && C.queue.length) { const q = C.queue.shift(); setTimeout(() => ask(...q), 500); } }
function understand(t) { const s = t.toLowerCase(); return /massing|option|element/.test(s) ? "massing" : /rule|broken|limit|permitted|height/.test(s) ? "rules" : /report/.test(s) ? "report" : /bedroom|kitchen|brief|room/.test(s) ? "brief" : "other"; }

const COLS = () => [0, 1, 2].map((n) => { if (n < 2) { const m = D.massing[n]; return { t: m.title, r: m.recommended, bua: m.floorArea, cov: m.limits.coverage.used, h: m.limits.height.used, el: m.elements, fl: "4 of " + fmt(3, "L"), warn: true }; } const F = figures(S.doc), el = S.doc.items.filter((i) => !i.sketch); return { t: "As it stands", bua: F.bua, cov: F.foot, h: F.h, el: el.length, fl: el.map((i) => i.floors).join(" and ") || "0", now: true }; });
function options() {
  const c = COLS(), row = (n, f, cls = "fig") => `<tr><td>${n}</td>${c.map((o, i) => `<td class="${S.preview === i ? "is-on" : ""}"><span class="${cls}">${f(o)}</span></td>`).join("")}</tr>`, big = innerHeight >= 860 && innerWidth > 1100;
  return `<p><b class="look">Look at this.</b> The two new options have 4 floors. The height allowed is on a condition: three storeys at most (clause 4.1.1; clause 3.2.4.1 allows four), with stilts (clause 3.2.3).</p><table class="opts"${ft("S69")}><thead><tr><th><span class="sr">Figure</span></th>${c.map((o, i) => `<th class="${S.preview === i ? "is-on" : ""}">${big ? optionPic(i) : ""}${o.t}${o.r ? "<small>Recommended</small>" : ""}</th>`).join("")}</tr></thead><tbody>
    ${row(`Built-up${big ? ", of " + fmt(1028, "A", true) : ""}`, (o) => fmt(o.bua, "A", !big))}${row("Coverage", (o) => fmt(o.cov, "A", !big))}${row("Height", (o) => fmt(o.h, "L"))}${row("Elements", (o) => o.el)}${row("Floors", (o) => o.fl)}
    <tr><td class="act"></td>${c.map((o, i) => `<td class="act">${btn(S.preview === i ? "Shown" : "Show", "preview", i, { on: S.preview === i })}</td>`).join("")}</tr><tr><td class="act"></td>${c.map((o, i) => `<td class="act">${btn(i < 2 ? "Keep anyway" : "Keep", "keep", i, { main: i === (S.preview ?? 0), f: "S70" })}</td>`).join("")}</tr></tbody></table>
    <p class="quiet">The limits are unverified. Outlines on the plan are indicative: right in area, placed by hand for this prototype.</p><div class="btns">${btn("Discard all", "discardAll")}</div>`;
}
function result(r) {
  if (r.state === "working") return "";
  if (r.kind === "massing" && r.state === "choose") return options();
  if (r.kind === "brief" && r.state === "choose") return `<p>${D.brief.summary} Look at the marked row before you add them.</p><table><thead><tr><th>Room</th><th class="r">No.</th><th class="r">Asked</th><th>From the brief</th></tr></thead><tbody>${D.brief.added.map((a) => { const odd = /home theatres/.test(a.words); return `<tr><td>${odd ? select("briefType", C.fix || a.type, ["Store", "Home theatre"], { label: "Type" }) : a.name}</td><td class="r fig">${a.count}</td><td class="r fig">${fmt(a.area, "A")}</td><td>“${esc(a.words)}”${odd && C.fix !== "Home theatre" ? ` <b class="look">Look at this: read as stores.</b>` : ""}${/No size/.test(a.notes.join()) ? ` <span class="quiet">No size given, so the library's size M is taken.</span>` : ""}</td></tr>`; }).join("")}</tbody></table><div class="btns">${btn("Add to the programme", "keepBrief", null, { main: true })}${btn("Discard all", "discardAll")}</div>`;
  if (r.state === "stopping") return `<p>Stopping after this step.</p>`;
  if (r.state === "stopped") return `<p><b>Stopped.</b> Nothing was changed.</p><div class="btns">${btn("Run it again", "again")}</div>`;
  if (r.state === "failed") return `<p class="bad"><b>Could not start.</b> The Massing designer needs a plot and its bye-law.</p><div class="btns">${btn("Open Site", "panel", "site")}</div>`;
  if (r.state === "discarded") return `<p>All options were discarded. Nothing was changed.</p>`;
  if (r.state === "kept") return `<p><b>Kept: ${esc(r.kept)}.</b> ${r.kind === "massing" ? "It is now the design. The earlier one is still there." : "The rows are in the programme."}</p><div class="btns">${btn("Go back to the earlier option", "goBack", null, { f: "S71" })}</div>`;
  if (r.kind === "rules" && r.open) return `<p>The rules could not be checked. ${r.open}.</p><div class="btns">${btn("Open Rules", "openFold", "sheet")}</div>`;
  if (r.kind === "rules") return r.found.length ? `<p>The rules were checked. This is what the design breaks:</p>${r.found.map((t) => `<p class="bad">${esc(t)}</p>`).join("")}<p>${D.adviser.headline} The repair is in Issues, for you to keep or refuse.</p><div class="btns">${btn("Open Issues", "panel", "issues")}</div>` : `<p>No rule that was checked is broken. ${D.adviser.headline} Every value is still unverified.</p>`;
  if (r.kind === "report") return `<p>The feasibility report is made.</p><div class="btns">${btn("Open Report", "panel", "report")}</div>`;
  if (r.out === "other") return `<p>This prototype follows a fixed script and knows four requests: massing options, a programme from a brief, broken rules, and the report. Nothing was changed.</p>`;
  return "";
}
const STATE = { working: "Working", stopping: "Stopping", choose: "Choose one", kept: "Kept", discarded: "Discarded", finished: "Finished", stopped: "Stopped", failed: "Could not start" };
const runHtml = (r) => { const L = STEP[r.kind], live = working() && r === C.run;
  return `<p class="you">${esc(r.words)}${r.sel ? ` <span class="quiet">about ${esc(r.sel)}</span>` : ""}</p>${live ? `<ul class="steps">${L.slice(0, r.at + 1).map(([a, t], i) => `<li class="${i === r.at ? "now" : ""}">${i === r.at ? `<svg class="i turn" viewBox="0 0 24 24">${ICONS["loader-circle"]}</svg>` : ico("check")}<span><b>${a}</b> ${t}</span></li>`).join("")}</ul>` : ""}${result(r)}${L && !live && r.at ? fold("steps" + r.kind, "What the team did", `${Math.min(r.at, L.length)} steps`, `<ul class="steps">${L.slice(0, r.at).map(([a, t]) => `<li>${ico("check")}<span><b>${a}</b> ${t}</span></li>`).join("")}</ul>`) : ""}`; };

const DRAW = {
  attach: () => `<h3>Attach</h3><p class="quiet">Give Arcazar a brief, a drawing or a picture with your request.</p><div class="btns">${btn("Choose a file", "tell", "attach")}${btn("Paste a brief", "ask", "brief")}</div>`,
  history: () => { const l = [C.run, ...C.past].filter(Boolean); return `<h3>Earlier work</h3>${l.map((r, i) => `<button type="button" class="kv" style="width:100%"${at("recall", i)}><span>${esc(r.words)}</span><span class="quiet">${STATE[r.state]}</span></button>`).join("") || `<p class="empty">No items yet</p>`}`; },
  settings: () => `<h3${ft("W94")} tabindex="-1">Model and keys</h3><p>The test model is set up. It follows a fixed script and does not understand words. The key is kept on the server only: it is never shown here and never stored in a project.</p><h3${ft("W95")} tabindex="-1">Limits and usage</h3>${kv("One run", "150,000 tokens, ₹150")}${kv("Tasks in a run", "8, in 2 rounds")}${kv("Steps in a task", "20")}${kv("Side by side", "4 tasks")}`,
  team: () => C.log ? `<div class="kv"><h3>What the ${esc(C.log)} did</h3>${btn("Back to the team", "agentLog", "")}</div>${C.log === "Massing designer" ? D.log.map((l) => `<div class="kv"><span>${LOGWORDS[l.tool]}</span><span class="quiet">${l.title}, step ${l.step}</span></div>`).join("") : `<p class="empty">No items yet</p>`}`
    : `<h3>The team</h3>${D.agents.map((a) => { const code = /It is code/.test(a.purpose), off = S.agents[a.id] === false; return `<div class="issue"><div class="kv"><b style="font-weight:600">${a.name}</b><span style="display:flex;gap:6px">${btn("Log", "agentLog", a.name, { f: "S75" })}${code ? "" : btn(off ? "Off" : "On", "agentSwitch", a.id, { on: !off, f: "S73" })}</span></div><p class="quiet">${esc(a.purpose)}</p>${code ? "" : `<div class="btns">${btn("Change", "tell", "agent-" + a.id)}</div>`}</div>`; }).join("")}<div class="btns">${btn("Add an agent", "tell", "agentAdd")}</div>
    <div class="group"><h3${ft("W87")} tabindex="-1">Connect an assistant</h3><p class="quiet">Another assistant can work on this project through its own address. Its token is shown once.</p>${S.token ? `${kv("Address", "http://localhost/mcp")}${kv("Token", S.token)}<div class="btns">${btn("Copy", "copyToken", null, { icon: "copy" })}${btn("End the connection", "token", "", {})}</div>` : `<div class="btns">${btn("Make a connection", "token", "1", { f: "S74" })}</div>`}</div>`,
};

function chatGeometry() {
  const c = $("#chat"), W = innerWidth, p = $("#panel"), block = S.block ? $("#block").offsetWidth : 0, want = C.open ? Math.min(660, Math.max(parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--chat-w")), W - 2 * (block + 8))) : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--chat-w"));
  let l = p && !p.classList.contains("wide") ? p.offsetLeft + p.offsetWidth + 8 : 76, r = W - block - 8; if (r - l < 300) l = 76;
  const w = Math.min(want, r - l); c.style.width = w + "px"; c.style.left = Math.max(l, Math.min((W - w) / 2, r - w)) + "px"; c.style.maxHeight = C.open ? Math.max(300, Math.round(innerHeight * 0.55)) + "px" : "";
}
function chat() {
  const c = $("#chat"), r = C.run; c.hidden = S.shown === "view"; let h = "";
  const s = S.sel && find(S.sel), line = (inner, end) => `<div class="line">${ico("messages-square")}${inner}${end}</div>`;
  const send = ic("arrow-up", "Send", "send", null, { key: "Enter" }), stop = btn("Stop", "stop", null, { cls: "stop", icon: "square-stop", f: "S68", off: r?.state === "stopping" });
  const box = `<input data-k="chat" data-kind="keep" placeholder="Ask Arcazar" aria-label="Ask Arcazar AI"${ft("W09 W70 W86")} autocomplete="off">`;
  const up = ic("chevron-down", "Open the conversation", "chat", "open", { f: "S72" }).replace("<svg", '<svg style="transform:rotate(180deg)"');
  if (!C.open) {
    if (working()) h = line(`<button type="button" class="state"${at("chat", "open")}><svg class="i turn" viewBox="0 0 24 24" style="color:var(--ink)">${ICONS["loader-circle"]}</svg><span><b>${STEP[r.kind][Math.min(r.at, STEP[r.kind].length - 1)][0]}</b> ${STEP[r.kind][Math.min(r.at, STEP[r.kind].length - 1)][1]}</span></button>`, stop);
    else if (r?.state === "choose") h = line(`<button type="button" class="state"${at("chat", "open")}><span><b>${r.kind === "massing" ? "3 options wait" : "1 proposal waits"}</b> for you</span></button>`, btn("Choose", "chat", "open", { main: true }));
    else if (r?.state === "stopped" && !r.seen) h = line(`<button type="button" class="state"${at("chat", "open")}><span><b>Stopped.</b> Nothing was changed</span></button>`, btn("Run it again", "again") + ic("x", "Clear", "seen"));
    else h = line(box, up + send);
  } else {
    const tab = (k, n, i, f) => ic(i, n, "drawer", k, { on: C.drawer === k, f });
    h = `<div class="bar2"><h2>${C.drawer ? { attach: "Attach", history: "Earlier work", settings: "Settings of the AI", team: "Agents" }[C.drawer] : r ? STATE[r.state] : "Arcazar AI"}</h2>${r && !working() ? ic("plus", "New request", "newAsk") : ""}${tab("attach", "Attach a file", "paperclip", "")}${tab("team", "Agents", "users", "")}${tab("history", "Earlier work", "history", "")}${tab("settings", "Settings of the AI", "settings-2", "")}${ic("chevron-down", "Fold the chat", "chat", "", { key: "Esc" })}</div>
    <div class="talk" data-scroll="talk">${C.drawer ? DRAW[C.drawer]() : r ? runHtml(r) + C.queue.map((q) => `<p class="you">${esc(q[1])} <span class="quiet">waits its turn</span></p>`).join("") : starters()}</div>
    ${s ? (C.chip ? `<div class="btns" style="padding:6px 10px 0">About <span class="chip">${esc(s.name)}<button type="button"${at("chip")} aria-label="Do not send ${esc(s.name)} with the request">${ico("x")}</button></span></div>` : "") : ""}${line(box, working() ? stop + send : send)}`;
  }
  const at0 = C.shownRun; mount(c, h); chatGeometry();
  const key = C.open + "" + r?.state + r?.kind + C.drawer; if (at0 !== key) { C.shownRun = key; const t = $(".talk", c); if (t) t.scrollTop = 0; }
}
const starters = () => `<div class="issue"><div class="kv"><b style="font-weight:600">Massing options</b>${btn("Make the options", "ask", "massing", { main: true, f: "S64" })}</div><div style="display:flex;gap:12px"><label class="kv"><span>Elements</span>${input("chatf.n", C.form.n, "t", { label: "Number of elements" }).replace('class="', 'style="width:60px" class="')}</label><label class="kv"><span>Floors</span>${input("chatf.f", C.form.f, "n", { label: "Floors" }).replace('class="', 'style="width:44px" class="')}</label></div></div>
  <div class="issue kv"><span style="color:var(--text)"><b style="font-weight:600">Programme from a brief</b><br><span class="quiet">Rooms, numbers and sizes from the client's words</span></span>${btn("Read the brief", "ask", "brief", { f: "S65" })}</div><div class="issue kv"><span style="color:var(--text)"><b style="font-weight:600">Broken rules</b><br><span class="quiet">Which, why, and one correction to try</span></span>${btn("Explain", "ask", "rules", { f: "S66" })}</div><div class="issue kv" style="border:0"><b style="font-weight:600">Report</b>${btn("Make report", "ask", "report", { f: "S67" })}</div>`;
