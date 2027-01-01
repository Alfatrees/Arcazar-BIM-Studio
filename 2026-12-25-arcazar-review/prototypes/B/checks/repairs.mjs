// node repairs.mjs [folder of the prototype]   Presses the page as a person would, and reports each of the four repairs.
import {chromium} from '../../../study/judge/lib.mjs';
const dir=process.argv[2]||new URL('..',import.meta.url).href.replace(/^file:\/+/,'');const b=await chromium.launch();let bad=0;
const ok=(n,t,got)=>{if(!t)bad++;console.log(t?'PASS':'FAIL',n,'|',got)};
const part=async f=>{try{await f()}catch(e){ok('broke off',false,e.message.split('\n')[0]+' '+(e.log||''))}};
const page=async(w=1440,h=900,o={})=>{const g=await(await b.newContext({viewport:{width:w,height:h},...o})).newPage();g.errs=[];g.on('pageerror',e=>g.errs.push(e.message));g.setDefaultTimeout(3000);await g.goto(`file:///${dir}/index.html`);await g.waitForTimeout(400);return g};
const V=(g,s)=>g.locator(s+':visible').first().click();const D=(g,s)=>V(g,`[data-do="${s}"]`);
const rules=g=>g.locator('[data-do="box:rules"] .verdict').innerText();
const why=g=>g.locator('[data-do="box:rules"]').getAttribute('data-tip');

// 1 the plan is still
const place=g=>g.evaluate(()=>{const f=s=>{const e=document.querySelector(s);if(!e)return'';const r=e.getBoundingClientRect();return[r.x,r.y,r.width,r.height].map(n=>n.toFixed(1)).join()};return[document.querySelector('#scale')?.textContent,f('#plan [data-id=e0]'),f('#iso [data-id=e0]')].join(' ; ')});
for(const[w,h]of[[1440,900],[1024,768]])for(const v of['plan','3d','both']){const g=await page(w,h);await D(g,'view:'+v);await g.waitForTimeout(200);const a=await place(g);await V(g,'[aria-label="Open the chat"]');await g.waitForTimeout(400);const o=await place(g),panel=await g.locator('#deckC .panel').count();
 await D(g,'form:massing');await D(g,'makeOpts');await g.waitForTimeout(6000);const r=await place(g);await V(g,'#deckC [aria-label="Fold the chat"]');await g.waitForTimeout(400);const c=await place(g);
 ok(`1 still, ${w} ${v}: open, run, options, fold`,panel===1&&a===o&&a===r&&a===c,a===o?a:a+' -> '+o);await g.context().close()}

// 2 lengths
await part(async()=>{let g=await page();await g.locator('[data-id=e2]').first().click();const F=g.locator('#tag [data-k="t.w"]');
 const w=()=>g.evaluate(()=>S.m.els.find(e=>e.id==='e2').w);const type=async v=>{await F.click();await F.fill(v);await F.press('Enter');await g.waitForTimeout(60);return w()};
 const says=()=>g.evaluate(()=>{return [...document.querySelectorAll('#say:not([hidden]),#tag .err')].map(e=>e.innerText).join(' / ')});
 const good=async(v,m)=>{await g.evaluate(()=>{S.sel='e2';S.m.els.find(e=>e.id==='e2').w=3.3;S.drafts={};refresh()});const n=await type(v);ok(`2 ${await g.evaluate(()=>S.m.units)} ${v}`,Math.abs(n-m)<1e-6,n)};
 const no=async v=>{await g.evaluate(()=>{S.sel='e2';S.m.els.find(e=>e.id==='e2').w=3.3;S.drafts={};document.querySelector('#say').hidden=true;refresh()});const n=await type(v),s=await says();ok(`2 ${await g.evaluate(()=>S.m.units)} refuses ${JSON.stringify(v)}`,n===3.3&&s.length>10,n+' '+s);await F.press('Escape')};
 const both=[['850cm',8.5],['850 cm',8.5],['8500mm',8.5],['8.5 m',8.5],['8.5 metres',8.5],['12 ft',3.6576],['12ft 6in',3.81],['30 in',.762],["12'-6 1/2\"",3.8227],['12′-6 1/2″',3.8227],["12' 6\"",3.81],["12'-6 1/2",3.8227],['1/2"',.0127],["26'-6 1/2\"",8.0899]];
 const never=['25 6','850 c','8.5 yards','abc','0','-3','1,2,3','12,5','3m 50',"12'-61/2\"","12'-6 1/0\"",''];
 for(const x of[...both,['8.25',8.25],['1,250.5',1250.5]])await good(...x);for(const x of never)await no(x);
 await g.evaluate(()=>{S.m.units='imperial';refresh()});for(const x of[...both,['25.5',7.7724]])await good(...x);for(const x of never)await no(x);
 await type('25 6');const err=await g.locator('#tag .err').allInnerTexts();ok('2 the reason stands under the field',/cannot be read/.test(err.join()),err.join());
 await g.locator('[data-id=e0]').first().click({position:{x:4,y:4},force:true});await g.waitForTimeout(100);await g.evaluate(()=>{S.sel='e0';refresh()});ok('2 a refused size is not shown on another element',await F.inputValue()==='45′-11 1/8″',await F.inputValue());
 await g.context().close();
 g=await page();await D(g,'box:massing');await D(g,'tool:box');const i=g.locator('[data-k="box.w"]');await i.fill('850cm');await i.press('Enter');ok('2 new box 850cm',await g.evaluate(()=>S.opt.box.w)===8.5,await i.inputValue());
 await g.keyboard.press('Escape');await D(g,'box:rooms');await D(g,'tool:grid');const q=g.locator('[data-k="grid.across"]');const bays=()=>g.evaluate(()=>S.opt.grid.across);await q.fill('500cm, 4, 5');await q.press('Enter');const a1=await bays();await q.fill('5, x, 5');await q.press('Enter');ok('2 grid keeps its bays when one cannot be read',a1==='500cm, 4, 5'&&await bays()===a1,await bays());ok('2 no page errors',!g.errs.length,g.errs.join());await g.context().close()});

// 3 stopped
for(const o of[{},{hasTouch:true,isMobile:true}])for(const w of[1440,1024]){await part(async()=>{const g=await page(w,800,o);const dock=()=>g.locator('#dock').innerText();await D(g,'chat');await D(g,'form:massing');await D(g,'makeOpts');await g.waitForTimeout(500);await V(g,'#deckC [aria-label="Fold the chat"]');await D(g,'stop');await g.waitForTimeout(150);
 const t=await dock();await D(g,'box:rules');await D(g,'box:rules');const t2=await dock(),names=await g.locator('#dock button').evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect(),d=document.querySelector('#dock').getBoundingClientRect();return[e.getAttribute('aria-label')||e.innerText,r.left>=d.left&&r.right<=d.right+1]}));
 ok(`3 folded chat says Stopped, ${w}${o.hasTouch?' touch':''}`,/Stopped/.test(t)&&/Stopped/.test(t2),t.replace(/\s+/g,' '));ok('3 every button of the bar still there and inside it',['Attach a file','Agents','AI settings','Send'].every(n=>names.some(x=>x[0]===n))&&names.every(x=>x[1]),names.map(x=>x[0]).join(', '));
 await V(g,'#dock [data-k="chat"]');await D(g,'ask:massing');await g.waitForTimeout(200);await V(g,'#deckC [aria-label="Fold the chat"]');const t3=await dock();await g.waitForTimeout(6000);const t4=await dock();ok('3 gone with the next run',!/Stopped/.test(t3+t4)&&/wait for you/.test(t4),t4.replace(/\s+/g,' '));await g.context().close()})}

// 4 rules on a plot typed by bearings
const SIDES=[['90','20'],['6.12','14.08'],['348.69','15.30'],['263.83','18.61'],['180','27']];
const start=async(sides,units)=>{const g=await page();await D(g,'menu:project');await D(g,'newOpen');if(units)await D(g,'newUnits:'+units);const F=async(k,v)=>{const l=g.locator(`[data-k="${k}"]:visible`).first();await l.click();await l.fill(v);await g.keyboard.press('Tab')};g.F=F;await F('newName','House');await D(g,'create');await F('coord','26.8508, 80.9993');for(let i=0;i<sides.length;i++)for(const j of[0,1])await F(`side.${i}.${j}`,sides[i][j]);await D(g,'plotApply');return g};
const finish=async(g,road='12')=>{if(road)await g.F('road.0',road);await D(g,'useRoles');await D(g,'fold:site,law');await D(g,'lawApply');await D(g,'areaClass:Built-up area');await g.waitForTimeout(100)};
await part(async()=>{const g=await start(SIDES);const seen=[await why(g)];await finish(g);ok('4 typed plot 572.09 m² has its answer',await rules(g)==='Permitted',await rules(g)+' | '+await why(g)+' | before: '+seen);
 const v=await g.evaluate(()=>({area:plotArea(),lim:(verdict().lim||[]).map(l=>+l.max.toFixed(2))}));
 // by hand: 150 × 2.00 + 150 × 1.80 + 200 × 1.75 + the rest × 1.50
 ok('4 built-up limit by hand',Math.abs(v.lim[1]-(920+(v.area-500)*1.5))<.01&&Math.abs(v.lim[0]-337.8)<1&&v.lim[2]===15,JSON.stringify(v));
 await D(g,'box:rules');await g.waitForTimeout(100);console.log('     ',(await g.locator('#deckR .body').innerText()).replace(/\s+/g,' ').slice(0,420));
 const put=f=>g.evaluate(f=>{S.m.els=[{id:'x',kind:'element',shape:'box',name:'X',cx:9,cy:12,w:14,d:12,rot:0,floors:3,fh:3.2,...f}];refresh();return verdict().word},f);
 ok('4 inside',await put({})==='Permitted','');ok('4 over the setback',await put({cx:7})==='Setback broken',await rules(g));ok('4 six floors',/over/.test(await put({floors:6})),await rules(g));await g.context().close()});
await part(async()=>{const g=await page();const r=await g.evaluate(()=>{const v=verdict(),f=verdict().lim.map(l=>l.max);S.m.els[0].floors=5;const w=verdict().word;S.m.els[0].floors=3;return{w:v.word,f,want:X.rules.limits.map(l=>l.limit),five:w,env:typeof limitsHere==='function'?limitsHere().env:null,envWant:X.rules.envelope_outline_m}});
 ok('4 the sample keeps the core’s own figures',r.w==='Permitted'&&r.five==='Height over'&&r.f.every((n,i)=>Math.abs(n-r.want[i])<.001)&&!!r.env&&r.envWant.every(p=>r.env.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.001)),JSON.stringify(r.f));
 const t=async(n,f,re)=>{const x=await g.evaluate(f=>{const k=clone(S.m);eval(f);const v=verdict();S.m=k;return v.state+': '+v.why},f);ok('4 no made-up verdict: '+n,x.startsWith('none')&&re.test(x),x)};
 await t('300 m² plot','S.m.plot={...S.m.plot,pts:[[0,0],[15,0],[15,20],[0,20]],roles:["front","side","rear","side"],roads:[12,null,null,null]}',/500/);
 await t('no road width','S.m.plot.roads=S.m.plot.roads.map(()=>null)',/road/);await t('road of 3 m','S.m.plot.roads[0]=3',/road/);await t('edge without a role','S.m.plot.roles[2]=null',/role/);
 await t('another use','S.m.law.use="Commercial office"',/use/);await t('non-built-up','S.m.area="Non-built-up area"',/area/i);
 await t('inward corner','S.m.plot={...S.m.plot,pts:[[0,0],[30,0],[30,15],[15,15],[15,30],[0,30]],roles:["front","side","side","side","rear","side"],roads:[12,0,0,0,0,0]}',/inward/);
 await t('too narrow','S.m.plot={...S.m.plot,pts:[[0,0],[200,0],[200,3],[0,3]],roles:["front","side","rear","side"],roads:[12,0,0,0]}',/outline/);await g.context().close()});
await part(async()=>{const g=await start(SIDES.map(([a,l])=>[a,l+' m']),'imperial');await finish(g,'40');ok('4 the same plot in feet',await rules(g)==='Permitted',await rules(g)+' '+await g.evaluate(()=>area(plotArea())));await g.context().close()});
console.log(bad?bad+' FAILED':'ALL PASS');await b.close();
