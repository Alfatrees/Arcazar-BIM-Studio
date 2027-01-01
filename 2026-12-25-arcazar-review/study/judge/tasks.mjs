// One rule for all: every press of the mouse = 1; a field typed into = 1 (Tab or Enter free); a choice from a list = 2; a click in the drawing = 1. Preset values that happen to be right are still typed.
import {chromium,open} from './lib.mjs';import fs from 'fs';
const b=await chromium.launch();const out={};const TODAY=[2,18,8,12,1,10,6,3,2,1];
for(const p of ['A','B','C']){const g=await open(b,p);g.setDefaultTimeout(3000);let c=0,f=0;const rows=[];
 const D=async(s)=>{await g.locator(s+':visible').first().click();c++;await g.waitForTimeout(80)};
 const F=async(s,v)=>{const l=g.locator(s+':visible').first();await l.click();await l.fill(v);await g.keyboard.press('Tab');c++;f++;await g.waitForTimeout(80)};
 const O=async(s,v)=>{await g.locator(s+':visible').first().selectOption({label:v});c+=2;await g.waitForTimeout(80)};
 const M=async(x,y)=>{await g.mouse.click(x,y);c++;await g.waitForTimeout(80)};
 const esc=async()=>{await g.evaluate(()=>document.activeElement.blur());await g.keyboard.press('Escape');await g.waitForTimeout(60)};
 const T=async(n,fn,chk)=>{c=0;f=0;let e='';try{await fn()}catch(x){e=x.message.split('\n')[0]}await g.waitForTimeout(150);const r=e||await g.evaluate(chk);rows.push([n,TODAY[n-1],c,f,r]);console.log(p,n,'today',TODAY[n-1],'now',c,'fields',f,JSON.stringify(r)?.slice(0,170))};
 const txt=`[document.querySelector('#block,#status')?.innerText||document.querySelector('[data-do="box:rules"]')?.innerText||''].join().replace(/\\s+/g,' ')`;
 const a=(x,y)=>`[data-act="${x}"]${y?`[data-arg="${y}"]`:''}`,d=x=>`[data-do="${x}"]`,k=x=>`[data-k="${x}"]`;
 const rowsB=[['90','20'],['6.12','14.08'],['348.69','15.30'],['263.83','18.61'],['180','27']];
 // start from the projects page, as the study did
 if(p==='A'){await D(a('panel','project'));await D(a('page','projects'))}if(p==='B'){await D(d('menu:project'));await D(d('page:projects'))}if(p==='C'){await D(d('menu:project'));await D(d('page:projects'))}
 await g.waitForTimeout(300);
 await T(1,async()=>{if(p==='A'){if(!await g.locator(k('new.name')+':visible').count())await D(a('page','new'));await F(k('new.name'),'House');await D(a('create'))}
  if(p==='B'){if(!await g.locator(k('newName')+':visible').count())await D(d('newOpen'));await F(k('newName'),'House');await D(d('create'))}
  if(p==='C'){await F('#newname','House');await D(d('create'))}},txt);
 await T(2,async()=>{if(p==='A'){if(!await g.locator(k('site.lat')+':visible').count())await D(a('siteForm','coords'));await F(k('site.lat'),'26.8508');await F(k('site.lon'),'80.9993');await D(a('siteApply','coords'));await D(a('rowAdd'));for(let i=0;i<5;i++)for(const j of[0,1])await F(k(`row.${i}.${j}`),rowsB[i][j]);await D(a('siteApply','bearings'))}
  if(p==='B'){await F(k('coord'),'26.8508, 80.9993');for(let i=0;i<5;i++)for(const j of[0,1])await F(k(`side.${i}.${j}`),rowsB[i][j]);await D(d('plotApply'))}
  if(p==='C'){await D(d('form:bearings'));await F(k('coords'),'26.8508, 80.9993');for(let i=0;i<5;i++)await F(k('b'+i),rowsB[i].join(' '));await D(d('apply:bearings'))}},`document.body.innerText.match(/57\\d\\.\\d\\d/)?.[0]`);
 await T(3,async()=>{if(p==='A'){await F(k('edge.0.road'),'12');await D(a('roles'));await O(k('doc.area'),'Built-up area');await D('#wall [data-arg="rules"]');await D(a('byelaw'))}
  if(p==='B'){await F(k('road.0'),'12');await D(d('useRoles'));await D(d('fold:site,law'));await D(d('lawApply'));await D(d('areaClass:Built-up area'))}
  if(p==='C'){await D(d('panel:rules'));await D(d('lawapply'));await D(d('edge:0'));await F('#road-0','12');await D(d('useroles'));}},txt);
 await esc();await esc();
 await T(4,async()=>{if(p==='A'){await D(a('tool','box'));await F(k('opt.box.w'),'14');await F(k('opt.box.d'),'12');await F(k('opt.box.f'),'3');await M(702,488)}
  if(p==='B'){await D(d('box:massing'));await D(d('tool:box'));await F(k('box.w'),'14');await F(k('box.d'),'12');await F(k('box.floors'),'3');await M(668,456)}
  if(p==='C'){if(!await g.locator(d('tool:box')+':visible').count())await D(d('stage:massing'));await D(d('tool:box'));await F('#opt-w','14');await F('#opt-d','12');await F('#opt-floors','3');await M(694,476)}},txt);
 await T(5,async()=>{},txt);
 await esc();await esc();
 await g.screenshot({path:`tmp/task4-${p}.png`});
 await T(6,async()=>{if(p==='A'){await D(a('tool','grid'));await F(k('opt.grid.a'),'5 4 5');await F(k('opt.grid.b'),'4 4 4');await M(702,488);await D(a('tool','room'));await O(k('opt.room.type'),'Living room');await M(541,626);await M(655,488)}
  if(p==='B'){await D(d('box:rooms'));await D(d('tool:grid'));const i=g.locator('.deck input:visible');await i.nth(0).fill('5 4 5');c++;f++;await g.keyboard.press('Tab');await i.nth(1).fill('4 4 4');c++;f++;await g.keyboard.press('Tab');await M(668,456);}
  if(p==='C'){await D(d('stage:rooms'));await D(d('tool:grid'));await F('#opt-across','5 4 5');await F('#opt-along','4 4 4');await D(d('setgrid'));await O('[data-in=roomtype]','Living room');await M(590,560)}},txt);
 await g.screenshot({path:`tmp/task6-${p}.png`});
 const g0=g;out[p]=rows;await g.context().close();}
fs.writeFileSync('tasks1.json',JSON.stringify(out));await b.close();
