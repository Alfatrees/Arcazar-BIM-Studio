// The judge's clean probe on the states these repairs made, phone width included.
import { chromium, open } from './judge/lib.mjs'; import { probeFn } from './judge/measure.mjs';
const b = await chromium.launch(); let bad = 0;
const st = { start: () => {}, house: () => { S.sel = 'i0'; render(); }, missing: () => { S.doc.area = ''; S.doc.edges[0].road = null; S.panel = 'rules'; render(); }, chooser: () => { S.doc.byelaw = false; S.doc.area = ''; S.panel = 'rules'; render(); }, views: () => { S.panel = 'views'; render(); }, feet: () => { S.unit = 'ft'; S.doc.edges[0].road = null; S.sel = 'i0'; S.panel = 'rules'; render(); } };
for (const sz of [[1440, 900], [1024, 768], [390, 844]]) for (const th of ['dark', 'light']) for (const [k, f] of Object.entries(st)) {
  const g = await open(b, 'A', sz, 'dark'); if (th === 'light') await g.evaluate(() => { S.theme = 'light'; render(); });
  await g.evaluate(f); await g.waitForTimeout(500); const r = await g.evaluate(probeFn); r.errs = g.errs;
  const l = ['covered', 'cut', 'small', 'contrast', 'out', 'errs'].filter((x) => r[x].length).map((x) => x + ' ' + JSON.stringify(r[x]).slice(0, 220)); if (r.scroll) l.push('PAGE SCROLLS'); if (l.length) bad++;
  console.log(sz[0], th, k, l.length ? l.join(' | ') : 'clean'); await g.context().close(); }
console.log(bad, 'states with a finding'); await b.close();
