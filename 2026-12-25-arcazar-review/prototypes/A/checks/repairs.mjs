// Checks the three repairs of 2026-12-25. node repairs.mjs [folder of the prototype]
import { chromium } from '../../../study/judge/lib.mjs';
const base = process.argv[2] || 'C:/Users/arpra/claude-api-apps/apps/2026-12-25-arcazar-review/prototypes/A';
const b = await chromium.launch(); let bad = 0;
const ok = (n, v, got) => { if (!v) bad++; console.log(v ? 'pass' : 'FAIL', n, v ? '' : '-> ' + JSON.stringify(got)); };
const open = async (o = {}, f = 'index.html') => { const g = await (await b.newContext({ viewport: { width: 1440, height: 900 }, ...o })).newPage(); g.errs = []; g.on('pageerror', (e) => g.errs.push(e.message)); g.on('console', (m) => m.type() === 'error' && g.errs.push(m.text())); g.setDefaultTimeout(3000); await g.goto(`file:///${base}/${f}`); await g.waitForTimeout(400); return g; };
const name = (g) => g.evaluate(() => document.querySelector('#props h2')?.innerText || 'nothing');
const at = (g) => g.evaluate(() => { const i = S.doc.items[0], r = S.doc.rooms[0].o[0]; return { x: i.x, y: i.y, rx: r[0], ox: V.plan.ox, undo: S.undo.length, issues: openIssues().filter((c) => c.sev).length }; });
const block = (g) => g.evaluate(() => document.querySelector('#block .verd').innerText.replace(/\s+/g, ' '));
// centre of a room on the page
const room = (g, n) => g.evaluate((n) => { const q = S.doc.rooms.filter((r) => r.level === S.level)[n], c = mid(q.o); return [V.plan.ox + c[0] * V.plan.s, V.plan.oy - c[1] * V.plan.s, q.name]; }, n);
const drag = async (g, x, y, dx) => { await g.mouse.move(x, y); await g.mouse.down(); await g.mouse.move(x + dx, y, { steps: 8 }); await g.mouse.up(); await g.waitForTimeout(250); };

for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) for (const touch of [false, true]) {
  const g = await open({ viewport: { width: w, height: h }, hasTouch: touch }), T = `${w}${touch ? ' touch' : ''}:`;
  const press = async (x, y) => { touch ? await g.touchscreen.tap(x, y) : await g.mouse.click(x, y); await g.waitForTimeout(200); };
  // a room whose centre is not under a bar or a panel
  const n = await g.evaluate(() => S.doc.rooms.filter((r) => r.level === S.level).findIndex((r) => { const c = mid(r.o), e = document.elementFromPoint(V.plan.ox + c[0] * V.plan.s, V.plan.oy - c[1] * V.plan.s); return e?.closest(`[data-item="${r.id}"]`); }));
  const [x, y, r] = await room(g, n);
  await press(x, y); ok(`${T} first press chooses the house`, await name(g) === 'Main house', await name(g));
  const reach = await g.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest('#canvas'), [x, y]);
  if (!reach) { console.log('note', T, 'the values cover this point now'); await g.context().close(); continue; }
  if (!touch) { const p = await at(g); await drag(g, x, y, -40); const q = await at(g);
    ok(`${T} dragging it moves the house, with its rooms`, q.x < p.x - 0.5 && Math.abs((q.x - p.x) - (q.rx - p.rx)) < 0.001, [p, q]); ok(`${T} the plan stays`, q.ox === p.ox, [p.ox, q.ox]); ok(`${T} the house stays chosen`, await name(g) === 'Main house', await name(g)); ok(`${T} the layout issues stay`, q.issues === p.issues && p.issues > 0, [p.issues, q.issues]); ok(`${T} one step to undo`, q.undo === p.undo + 1, q.undo);
    await g.keyboard.press('Control+z'); await g.waitForTimeout(200); ok(`${T} undo brings it back`, (await at(g)).x === p.x, await at(g)); }
  await press(x, y); ok(`${T} second press chooses the room`, await name(g) === r, await name(g));
  await g.context().close();
}
{ const g = await open(), [x, y] = await room(g, 0), [X, Y, r2] = await room(g, 1);
  await g.mouse.move(x, y); await g.waitForTimeout(150); ok('the name under the pointer is what a press takes: house', await g.evaluate(() => find(S.hover)?.name) === 'Main house', await g.evaluate(() => S.hover));
  await g.mouse.click(x, y); await g.waitForTimeout(150); await g.mouse.click(x, y); await g.waitForTimeout(150); await g.mouse.click(X, Y); await g.waitForTimeout(150); ok('from one room straight to the next', await name(g) === r2, await name(g));
  await g.keyboard.press('Escape'); await g.mouse.click(x, y); await g.waitForTimeout(150); ok('after Escape the house again', await name(g) === 'Main house', await name(g));
  const p = await at(g); await g.keyboard.press('Escape'); await g.waitForTimeout(100); await drag(g, x, y, 60); const q = await at(g); ok('nothing chosen: a drag still pans', q.x === p.x && q.ox === p.ox + 60, [p, q]); ok('no error', !g.errs.length, g.errs); await g.context().close(); }

// 2. the verdict before the area class
{ const g = await open(); await g.evaluate(() => { ACT.page('new'); }); await g.fill('[data-k="new.name"]', 'House'); await g.click('[data-act="create"]');
  await g.evaluate(() => { setPlot(clone(D.plot.outline_m), 'by hand'); }); await g.waitForTimeout(150);
  await g.keyboard.press('Escape'); await g.click('#wall [data-arg="rules"]'); await g.fill('[data-k="bl.road"]', '12'); await g.click('[data-act="byelaw"]'); await g.waitForTimeout(250);
  const all = () => g.evaluate(() => document.querySelector('#panel').innerText); const no = (t) => !/permitted/i.test(t);
  ok('area class left open: verdict names it', /choose the area class/i.test(await block(g)) && no(await block(g)), await block(g)); ok('Rules does not say Permitted', no(await all()), (await all()).slice(0, 160));
  await g.click('#wall [data-arg="report"]'); await g.waitForTimeout(150); ok('Report does not say Permitted', no(await all()), await all());
  await g.evaluate(() => { window.FAST = true; ask('rules'); }); await g.waitForTimeout(700); const c = await g.evaluate(() => document.querySelector('#chat .talk').innerText); ok('the chat does not say that no rule is broken', !/No rule that was checked is broken|permitted/i.test(c) && /area class/i.test(c), c);
  await g.evaluate(() => { ACT.chat(''); ACT.verdict(); }); await g.waitForTimeout(250); const s = g.locator('#panel [data-k="doc.area"]'); ok('Rules asks for it there', await s.count() === 1, await s.count());
  if (await s.count()) await s.selectOption('Built-up area'); await g.waitForTimeout(250); ok('chosen: Permitted, unverified', /^Permitted, unverified/.test(await block(g)), await block(g));
  await g.evaluate(() => setValue2('edge.0.road', null)); await g.waitForTimeout(200); ok('road taken away: verdict names it', /road width/.test(await block(g)) && no(await all()), await block(g)); ok('no error', !g.errs.length, g.errs); await g.context().close(); }

// 3. the word "block"
{ const g = await open(); const found = await g.evaluate(async () => { const o = [], w = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40))), look = (k) => { const t = [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[data-tip],[placeholder]')].map((e) => [e.getAttribute('aria-label'), e.dataset.tip, e.placeholder].join(' '))].join('\n'); for (const m of t.match(/.*\bblocks?\b.*/gi) || []) if (!/Sheets and title blocks/.test(m)) o.push(k + ': ' + m.trim()); };
    S.planned = true; for (const k of ['', ...Object.keys(P)]) { S.panel = k || null; for (const f of ['figs', 'plotrules', 'notchecked', 'values', 'sheet', 'submit', 'repairs', 'propmore']) S.open[f] = true; render(); await w(); look(k); } S.panel = null; for (const k of ['projects', 'signin', 'broken', 'byelaws']) { S.page = k; render(); await w(); look(k); } S.page = null; for (const k of Object.keys(DRAW)) { C.open = true; C.drawer = k; render(); await w(); look(k); } return [...new Set(o)]; }); ok('no "block" on index.html', !found.length, found); ok('the planned tool keeps its name', await g.evaluate(() => FEATURES.P.some((p) => p.name === 'Sheets and title blocks')), ''); await g.context().close();
  const s = await open({}, 'states.html'), t = await s.evaluate(() => (document.body.innerText + [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ')).match(/.*\bblocks?\b.*/gi)); ok('no "block" on states.html', !t, t); }
console.log(bad ? bad + ' FAILED' : 'all passed'); await b.close();
